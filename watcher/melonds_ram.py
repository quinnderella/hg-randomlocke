"""
Read-only live Nintendo DS Main RAM reader for melonDS (Pokemon HeartGold / SoulSilver).
Locates the 4 MB DS Main RAM buffer via official NDS ROM header signature
('POKEMON HG\\0\\0IPK*' / 'POKEMON SS\\0\\0IPG*') so it works across melonDS updates
without hardcoded emulator offsets.

Follows HeartGold/SoulSilver's internal SaveData pointer to read the contiguous
live General + Storage blocks (party with live HP, badges, playtime, PC boxes 1-18)
using only ~137 KB per poll and zero writes to emulator memory.
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import struct
from typing import Any

from sav_sync import (
    BOX_COUNT,
    BOX_NAME_LEN,
    BOX_NAMES_OFS,
    BOX_SLOTS,
    BOX_STRIDE,
    DEAD_BOX_RE,
    GENERAL_SIZE,
    PARTY_COUNT_OFS,
    PARTY_OFS,
    SIZE_PARTY,
    SIZE_STORED,
    STORAGE_SIZE,
    STORAGE_START,
    TRAINER_OFS,
    decode_gen4_string,
    parse_pk4_entity,
    u16,
)

DS_RAM_SIZE = 0x400000  # 4 MB Nintendo DS Main RAM (0x02000000 - 0x023FFFFF)
DS_RAM_BASE_ADDR = 0x02000000
ROM_HEADER_RAM_OFS = 0x3FFE00  # Mirror of NDS cartridge header at 0x023FFE00

# Offset from SaveData* to the start of the live General block (verified on HGSS RAM)
# General + 0x64 = Trainer block (+0xD054), General + 0x94 = Party (+0xD084),
# General + 0xF700 = Storage block (+0x1C6F0).
SAVEDATA_TO_GENERAL_OFS = 0xCFF0
LIVE_BLOCK_TOTAL_SIZE = STORAGE_START + STORAGE_SIZE  # 0x21A10 (~137 KB)

# Static DS RAM offsets of the global SaveData* pointer per HGSS game code
SAVEDATA_PTR_BY_GAMECODE: dict[str, int] = {
    "IPKE": 0x11186C,  # HeartGold US / EN
    "IPGE": 0x11186C,  # SoulSilver US / EN
    "IPKS": 0x11188C,  # HeartGold ES
    "IPGS": 0x11188C,  # SoulSilver ES
    "IPKF": 0x11188C,  # HeartGold FR
    "IPGF": 0x11188C,  # SoulSilver FR
    "IPKD": 0x11188C,  # HeartGold DE
    "IPGD": 0x11188C,  # SoulSilver DE
    "IPKI": 0x11188C,  # HeartGold IT
    "IPGI": 0x11188C,  # SoulSilver IT
    "IPKJ": 0x110DC4,  # HeartGold JP
    "IPGJ": 0x110DC4,  # SoulSilver JP
}

VALID_ROM_PREFIXES = (b"POKEMON HG\x00\x00IPK", b"POKEMON SS\x00\x00IPG")

PROCESS_VM_READ = 0x0010
PROCESS_QUERY_INFORMATION = 0x0400
TH32CS_SNAPPROCESS = 0x00000002
MEM_COMMIT = 0x1000
PAGE_READWRITE = 0x04


class _MEMORY_BASIC_INFORMATION(ctypes.Structure):
    _fields_ = [
        ("BaseAddress", ctypes.c_void_p),
        ("AllocationBase", ctypes.c_void_p),
        ("AllocationProtect", wt.DWORD),
        ("PartitionId", wt.WORD),
        ("RegionSize", ctypes.c_size_t),
        ("State", wt.DWORD),
        ("Protect", wt.DWORD),
        ("Type", wt.DWORD),
    ]


class _PROCESSENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", wt.DWORD),
        ("cntUsage", wt.DWORD),
        ("th32ProcessID", wt.DWORD),
        ("th32DefaultHeapID", ctypes.c_void_p),
        ("th32ModuleID", wt.DWORD),
        ("cntThreads", wt.DWORD),
        ("th32ParentProcessID", wt.DWORD),
        ("pcPriClassBase", wt.LONG),
        ("dwFlags", wt.DWORD),
        ("szExeFile", wt.WCHAR * 260),
    ]


_k32 = ctypes.windll.kernel32
_k32.CreateToolhelp32Snapshot.argtypes = [wt.DWORD, wt.DWORD]
_k32.CreateToolhelp32Snapshot.restype = wt.HANDLE
_k32.Process32FirstW.argtypes = [wt.HANDLE, ctypes.POINTER(_PROCESSENTRY32W)]
_k32.Process32FirstW.restype = wt.BOOL
_k32.Process32NextW.argtypes = [wt.HANDLE, ctypes.POINTER(_PROCESSENTRY32W)]
_k32.Process32NextW.restype = wt.BOOL
_k32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
_k32.OpenProcess.restype = wt.HANDLE
_k32.CloseHandle.argtypes = [wt.HANDLE]
_k32.CloseHandle.restype = wt.BOOL
_k32.VirtualQueryEx.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.POINTER(_MEMORY_BASIC_INFORMATION), ctypes.c_size_t]
_k32.VirtualQueryEx.restype = ctypes.c_size_t
_k32.ReadProcessMemory.argtypes = [
    wt.HANDLE,
    ctypes.c_void_p,
    ctypes.c_void_p,
    ctypes.c_size_t,
    ctypes.POINTER(ctypes.c_size_t),
]
_k32.ReadProcessMemory.restype = wt.BOOL


def find_melonds_pids() -> list[int]:
    """Enumerate running melonDS process IDs using Win32 Toolhelp32 (no subprocess)."""
    snap = _k32.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
    if not snap or snap == wt.HANDLE(-1).value:
        return []
    pids: list[int] = []
    try:
        entry = _PROCESSENTRY32W()
        entry.dwSize = ctypes.sizeof(_PROCESSENTRY32W)
        if _k32.Process32FirstW(snap, ctypes.byref(entry)):
            while True:
                exe_low = entry.szExeFile.lower()
                if "melonds" in exe_low and exe_low.endswith(".exe"):
                    pids.append(int(entry.th32ProcessID))
                if not _k32.Process32NextW(snap, ctypes.byref(entry)):
                    break
    finally:
        _k32.CloseHandle(snap)
    return pids


def _rpm(handle: int, address: int, size: int) -> bytes | None:
    buf = ctypes.create_string_buffer(size)
    read = ctypes.c_size_t(0)
    ok = _k32.ReadProcessMemory(handle, ctypes.c_void_p(address), buf, size, ctypes.byref(read))
    if not ok or read.value != size:
        return None
    return buf.raw


def parse_live_hgss_blocks(
    general: bytes,
    storage: bytes,
    gamedata: dict[str, Any],
    box18_is_dead: bool = True,
) -> dict[str, Any] | None:
    """Parse live General + Storage blocks extracted from melonDS RAM."""
    if len(general) < GENERAL_SIZE or len(storage) < STORAGE_SIZE:
        return None

    party_count = general[PARTY_COUNT_OFS]
    if party_count < 1 or party_count > 6:
        # Title screen or save not yet loaded; never overwrite cloud with 0 party
        return None

    char_table = gamedata["gen4Chars"]
    party: list[dict[str, Any]] = []
    for slot in range(party_count):
        ofs = PARTY_OFS + slot * SIZE_PARTY
        mon = parse_pk4_entity(general[ofs : ofs + SIZE_PARTY], True, "team", f"p{slot}", gamedata)
        if not mon or (not mon.get("isEgg") and not (1 <= mon["speciesId"] <= 493)):
            return None
        party.append(mon)

    trainer_name = decode_gen4_string(general, TRAINER_OFS, 16, char_table) or "Entrenador"
    johto_mask = general[TRAINER_OFS + 0x1A]
    game_clear = (general[TRAINER_OFS + 0x1D] & 1) == 1
    kanto_mask = general[TRAINER_OFS + 0x1F]
    hours = u16(general, TRAINER_OFS + 0x22)
    minutes = general[TRAINER_OFS + 0x24]

    if hours > 999 or minutes > 59:
        return None

    badges: list[str] = []
    for i in range(8):
        if johto_mask & (1 << i):
            badges.append(f"johto_{i + 1}")
    if game_clear:
        badges.append("johto_league")
    for i in range(8):
        if kanto_mask & (1 << i):
            badges.append(f"kanto_{i + 1}")

    box_names: list[str] = []
    for b in range(BOX_COUNT):
        b_name = decode_gen4_string(storage, BOX_NAMES_OFS + b * BOX_NAME_LEN, BOX_NAME_LEN, char_table)
        box_names.append(b_name or f"Caja {b + 1}")

    box_mons: list[dict[str, Any]] = []
    dead_mons: list[dict[str, Any]] = []
    for b in range(BOX_COUNT):
        is_dead = (box18_is_dead and b == 17) or bool(DEAD_BOX_RE.search(box_names[b]))
        status = "dead" if is_dead else "box"
        box_base = b * BOX_STRIDE
        for s in range(BOX_SLOTS):
            ofs = box_base + s * SIZE_STORED
            mon = parse_pk4_entity(storage[ofs : ofs + SIZE_STORED], False, status, f"b{b}s{s}", gamedata)
            if mon:
                if is_dead:
                    dead_mons.append(mon)
                else:
                    box_mons.append(mon)

    return {
        "trainerName": trainer_name,
        "playTime": f"{hours}h {minutes:02d}m",
        "badges": badges,
        "party": party,
        "box": box_mons,
        "dead": dead_mons,
        "allPokemon": party + box_mons + dead_mons,
    }


class MelonDSLiveReader:
    """Caches the discovered DS Main RAM base address for near-zero CPU polling."""

    def __init__(self) -> None:
        self._pid: int | None = None
        self._ram_base: int | None = None
        self._game_code: str | None = None

    def reset(self) -> None:
        self._pid = None
        self._ram_base = None
        self._game_code = None

    @property
    def game_code(self) -> str | None:
        return self._game_code

    def _locate_ds_ram(self, handle: int) -> tuple[int, str] | None:
        addr = 0
        mbi = _MEMORY_BASIC_INFORMATION()
        mbi_size = ctypes.sizeof(mbi)
        while addr < 0x7FFFFFFFFFFF:
            if not _k32.VirtualQueryEx(handle, ctypes.c_void_p(addr), ctypes.byref(mbi), mbi_size):
                break
            if (
                mbi.State == MEM_COMMIT
                and (mbi.Protect & PAGE_READWRITE)
                and DS_RAM_SIZE <= mbi.RegionSize <= 0x2000000
            ):
                hdr = _rpm(handle, mbi.BaseAddress + ROM_HEADER_RAM_OFS, 16)
                if hdr and hdr[:15] in VALID_ROM_PREFIXES:
                    code = hdr[12:16].decode("ascii", errors="ignore")
                    return (int(mbi.BaseAddress), code)
            addr = (mbi.BaseAddress or 0) + mbi.RegionSize
        return None

    def read_live_save(
        self,
        gamedata: dict[str, Any],
        box18_is_dead: bool = True,
    ) -> dict[str, Any] | None:
        pids = find_melonds_pids()
        if not pids:
            self.reset()
            return None

        # Prefer cached PID if still alive
        ordered_pids = [self._pid] + [p for p in pids if p != self._pid] if self._pid in pids else pids

        for pid in ordered_pids:
            handle = _k32.OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_INFORMATION, False, pid)
            if not handle:
                continue
            try:
                # Verify cached base address still holds the HGSS ROM header
                if self._pid == pid and self._ram_base is not None:
                    hdr = _rpm(handle, self._ram_base + ROM_HEADER_RAM_OFS, 16)
                    if not (hdr and hdr[:15] in VALID_ROM_PREFIXES):
                        self._ram_base = None
                        self._game_code = None

                if self._pid != pid or self._ram_base is None:
                    found = self._locate_ds_ram(handle)
                    if not found:
                        continue
                    self._pid = pid
                    self._ram_base, self._game_code = found

                ptr_ofs = SAVEDATA_PTR_BY_GAMECODE.get(self._game_code or "", 0x11186C)
                ptr_bytes = _rpm(handle, self._ram_base + ptr_ofs, 4)
                if not ptr_bytes:
                    continue
                save_ptr = struct.unpack_from("<I", ptr_bytes, 0)[0]
                if not (DS_RAM_BASE_ADDR <= save_ptr < DS_RAM_BASE_ADDR + DS_RAM_SIZE - LIVE_BLOCK_TOTAL_SIZE):
                    continue

                gen_ram_ofs = (save_ptr - DS_RAM_BASE_ADDR) + SAVEDATA_TO_GENERAL_OFS
                if gen_ram_ofs < 0 or gen_ram_ofs + LIVE_BLOCK_TOTAL_SIZE > DS_RAM_SIZE:
                    continue

                # Single fast 137 KB read of live General + Storage blocks
                blob = _rpm(handle, self._ram_base + gen_ram_ofs, LIVE_BLOCK_TOTAL_SIZE)
                if not blob:
                    continue

                general = blob[:GENERAL_SIZE]
                storage = blob[STORAGE_START : STORAGE_START + STORAGE_SIZE]
                parsed = parse_live_hgss_blocks(general, storage, gamedata, box18_is_dead=box18_is_dead)
                if parsed:
                    parsed["source"] = f"RAM ({self._game_code})"
                    return parsed
            finally:
                _k32.CloseHandle(handle)

        return None
