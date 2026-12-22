"""
Generation IV (Pokemon HeartGold / SoulSilver) .sav binary parser and
conflict-free Supabase / Local synchronization client for melonDS.
"""

from __future__ import annotations

import json
import re
import struct
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

PARTITION_SIZE = 0x40000
GENERAL_SIZE = 0xF628
GENERAL_GAP = 0xD8
STORAGE_START = GENERAL_SIZE + GENERAL_GAP  # 0xF700
STORAGE_SIZE = 0x12310

SIZE_STORED = 136
SIZE_PARTY = 236
PARTY_COUNT_OFS = 0x94
PARTY_OFS = 0x98
TRAINER_OFS = 0x64

BOX_COUNT = 18
BOX_SLOTS = 30
BOX_STRIDE = 0x1000
BOX_NAMES_OFS = 0x12008
BOX_NAME_LEN = 40

MAGIC_INTL = 0x20060623
MAGIC_KOR = 0x20070903

BLOCK_POSITION = [
    0, 1, 2, 3,  0, 1, 3, 2,  0, 2, 1, 3,  0, 3, 1, 2,
    0, 2, 3, 1,  0, 3, 2, 1,  1, 0, 2, 3,  1, 0, 3, 2,
    2, 0, 1, 3,  3, 0, 1, 2,  2, 0, 3, 1,  3, 0, 2, 1,
    1, 2, 0, 3,  1, 3, 0, 2,  2, 1, 0, 3,  3, 1, 0, 2,
    2, 3, 0, 1,  3, 2, 0, 1,  1, 2, 3, 0,  1, 3, 2, 0,
    2, 1, 3, 0,  3, 1, 2, 0,  2, 3, 1, 0,  3, 2, 1, 0,
    0, 1, 2, 3,  0, 1, 3, 2,  0, 2, 1, 3,  0, 3, 1, 2,
    0, 2, 3, 1,  0, 3, 2, 1,  1, 0, 2, 3,  1, 0, 3, 2,
]

DEAD_BOX_RE = re.compile(r"\b(muert|dead|rip|cement|caid|faint|grave|bajas|fallen)\w*", re.I)

PLAYER_DEFAULTS: dict[str, dict[str, str]] = {
    "charlie": {"id": "charlie", "name": "Charlie", "avatar": "ethan", "accent": "#f5b942"},
    "kaqui": {"id": "kaqui", "name": "Kaqui", "avatar": "silver", "accent": "#38bdf8"},
    "berzek": {"id": "berzek", "name": "Berzek", "avatar": "lance", "accent": "#f43f5e"},
    "koke": {"id": "koke", "name": "Koke", "avatar": "morty", "accent": "#10b981"},
}


def load_embedded_gamedata(resource_dir: Path) -> dict[str, Any]:
    gd_js = resource_dir / "gamedata.js"
    raw = gd_js.read_text(encoding="utf-8")
    prefix = "window.HG_DATA = "
    idx = raw.index(prefix) + len(prefix)
    body = raw[idx:].strip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


def u16(buf: bytes | bytearray | memoryview, ofs: int) -> int:
    return struct.unpack_from("<H", buf, ofs)[0]


def u32(buf: bytes | bytearray | memoryview, ofs: int) -> int:
    return struct.unpack_from("<I", buf, ofs)[0]


def _compare_counters(c1: int, c2: int) -> int:
    if c1 == 0xFFFFFFFF and c2 != 0xFFFFFFFE:
        return 1
    if c2 == 0xFFFFFFFF and c1 != 0xFFFFFFFE:
        return 0
    if c1 > c2:
        return 0
    if c1 < c2:
        return 1
    return 2


def get_active_partition(data: bytes, begin: int, length: int) -> int:
    if len(data) < PARTITION_SIZE + begin + length:
        return 0
    ofs1 = begin + length - 0x14
    ofs2 = ofs1 + PARTITION_SIZE

    m1 = u32(data, begin + length - 8)
    m2 = u32(data, PARTITION_SIZE + begin + length - 8)
    v1 = m1 in (MAGIC_INTL, MAGIC_KOR)
    v2 = m2 in (MAGIC_INTL, MAGIC_KOR)
    if v1 and not v2:
        return 0
    if v2 and not v1:
        return 1

    r_major = _compare_counters(u32(data, ofs1), u32(data, ofs2))
    if r_major != 2:
        return r_major
    r_minor = _compare_counters(u32(data, ofs1 + 4), u32(data, ofs2 + 4))
    return 1 if r_minor == 1 else 0


def _crypt_array(buf: bytearray, start: int, end: int, seed: int) -> None:
    s = seed & 0xFFFFFFFF
    for ofs in range(start, end, 2):
        s = (0x41C64E6D * s + 0x00006073) & 0xFFFFFFFF
        xor = (s >> 16) & 0xFFFF
        buf[ofs] ^= xor & 0xFF
        buf[ofs + 1] ^= (xor >> 8) & 0xFF


def _calc_pk4_checksum(buf: bytearray) -> int:
    total = 0
    for ofs in range(8, SIZE_STORED, 2):
        total = (total + u16(buf, ofs)) & 0xFFFF
    return total


def _unshuffle_blocks(buf: bytearray, sv: int) -> None:
    copy = bytes(buf[8:SIZE_STORED])
    base = sv * 4
    for i in range(4):
        src_block = BLOCK_POSITION[base + i]
        src_start = src_block * 32
        dst_start = 8 + i * 32
        buf[dst_start : dst_start + 32] = copy[src_start : src_start + 32]


def decrypt_pk4(raw: bytes) -> bytearray | None:
    buf = bytearray(raw)
    pv = u32(buf, 0)
    sanity = u16(buf, 4)
    chk = u16(buf, 6)
    if (pv == 0 and chk == 0) or sanity != 0:
        return None

    # SaveData (RAM and .sav) ALWAYS stores PK4 encrypted at rest.
    # Never fall back to plaintext: a mid-operation torn RAM read while the game
    # temporarily XOR-decrypts a shuffled block in-place still sums to chk and
    # would otherwise decode shuffled garbage!
    dec = bytearray(buf)
    sv = (pv >> 13) & 31
    _crypt_array(dec, 8, SIZE_STORED, chk)
    if len(dec) >= SIZE_PARTY:
        _crypt_array(dec, SIZE_STORED, SIZE_PARTY, pv)
    _unshuffle_blocks(dec, sv)

    if _calc_pk4_checksum(dec) == chk:
        return dec
    return None


def decode_gen4_string(buf: bytes | bytearray, start: int, byte_len: int, char_table: list[str]) -> str:
    chars: list[str] = []
    for ofs in range(start, start + byte_len - 1, 2):
        code = u16(buf, ofs)
        if code in (0xFFFF, 0x0000):
            break
        if code == 0x246D:
            chars.append("♂")
        elif code == 0x246E:
            chars.append("♀")
        elif code < len(char_table) and char_table[code]:
            chars.append(char_table[code])
    return "".join(chars).strip()


def exp_at_level(growth: int, n: int) -> int:
    if n <= 1:
        return 0
    n3 = n * n * n
    if growth == 0:
        return n3
    if growth == 1:
        if n <= 50:
            return (n3 * (100 - n)) // 50
        if n <= 68:
            return (n3 * (150 - n)) // 100
        if n <= 98:
            return (n3 * ((1911 - 10 * n) // 3)) // 500
        return (n3 * (160 - n)) // 100
    if growth == 2:
        if n <= 15:
            return (n3 * (((n + 1) // 3) + 24)) // 50
        if n <= 36:
            return (n3 * (n + 14)) // 50
        return (n3 * ((n // 2) + 32)) // 50
    if growth == 3:
        return max(0, (6 * n3) // 5 - 15 * n * n + 100 * n - 140)
    if growth == 4:
        return (4 * n3) // 5
    if growth == 5:
        return (5 * n3) // 4
    return n3


def calc_level_from_exp(growth: int, exp: int) -> int:
    for lv in range(100, 1, -1):
        if exp >= exp_at_level(growth, lv):
            return lv
    return 1


def parse_pk4_entity(
    raw: bytes,
    is_party: bool,
    status: str,
    tag: str,
    gamedata: dict[str, Any],
) -> dict[str, Any] | None:
    dec = decrypt_pk4(raw)
    if dec is None:
        return None

    species = u16(dec, 0x08)
    if species < 1 or species > 493:
        return None

    iv32 = u32(dec, 0x38)
    is_egg = ((iv32 >> 30) & 1) == 1
    if is_egg:
        pid = u32(dec, 0x00)
        egg_cycles = dec[0x14]
        met_loc_ext = u16(dec, 0x46)
        met_loc_dp = u16(dec, 0x80)
        met_loc_id = met_loc_ext or met_loc_dp
        route_name = gamedata.get("locationsEs", {}).get(str(met_loc_id), "")
        return {
            "uid": f"pk4_{pid:08x}_egg_{tag}",
            "pid": pid,
            "speciesId": 0,
            "isEgg": True,
            "eggCycles": egg_cycles,
            "eggSteps": egg_cycles * 255,
            "nickname": "Huevo",
            "level": 0,
            "shiny": False,
            "gender": "N",
            "natureId": None,
            "abilityId": 0,
            "itemId": 0,
            "moves": [],
            "metLocId": met_loc_id,
            "route": route_name,
            "status": status,
        }

    p_meta = gamedata["pokemon"][species]
    char_table = gamedata["gen4Chars"]

    pid = u32(dec, 0x00)
    held_item = u16(dec, 0x0A)
    tid = u16(dec, 0x0C)
    sid = u16(dec, 0x0E)
    exp = u32(dec, 0x10)
    ability_id = dec[0x15]
    nature_id = pid % 25

    evs = {
        "hp": dec[0x18],
        "atk": dec[0x19],
        "def": dec[0x1A],
        "spe": dec[0x1B],
        "spa": dec[0x1C],
        "spd": dec[0x1D],
    }

    max_moves = len(gamedata["movesEn"])
    moves = [
        m
        for m in (u16(dec, 0x28), u16(dec, 0x2A), u16(dec, 0x2C), u16(dec, 0x2E))
        if 0 < m < max_moves
    ]

    ivs = {
        "hp": iv32 & 0x1F,
        "atk": (iv32 >> 5) & 0x1F,
        "def": (iv32 >> 10) & 0x1F,
        "spe": (iv32 >> 15) & 0x1F,
        "spa": (iv32 >> 20) & 0x1F,
        "spd": (iv32 >> 25) & 0x1F,
    }

    gender_flag = (dec[0x40] >> 1) & 0x3
    gender = "M" if gender_flag == 0 else "F" if gender_flag == 1 else "N"

    raw_nick = decode_gen4_string(dec, 0x48, 22, char_table)
    if (
        raw_nick
        and raw_nick.upper() != p_meta["name"].upper()
        and raw_nick.upper() != p_meta["nameEs"].upper()
    ):
        nickname = raw_nick
    else:
        nickname = p_meta["name"]

    if is_party and len(dec) >= SIZE_PARTY and dec[0x8C] > 0:
        level = dec[0x8C]
        hp_cur = u16(dec, 0x8E)
        hp_max = u16(dec, 0x90)
    else:
        level = calc_level_from_exp(p_meta["growth"], exp)
        hp_cur = None
        hp_max = None

    shiny_xor = tid ^ sid ^ ((pid >> 16) ^ (pid & 0xFFFF))
    is_shiny = shiny_xor < 8

    met_loc_ext = u16(dec, 0x46)
    met_loc_dp = u16(dec, 0x80)
    met_loc_id = met_loc_ext or met_loc_dp
    route_name = gamedata.get("locationsEs", {}).get(str(met_loc_id), "")

    out: dict[str, Any] = {
        "uid": f"pk4_{pid:08x}_{species}_{tag}",
        "pid": pid,
        "speciesId": species,
        "nickname": nickname,
        "level": level,
        "shiny": is_shiny,
        "gender": gender,
        "natureId": nature_id,
        "abilityId": ability_id,
        "itemId": held_item,
        "moves": moves,
        "ivs": ivs,
        "evs": evs,
        "metLocId": met_loc_id,
        "route": route_name,
        "status": status,
    }
    if hp_cur is not None and hp_max is not None:
        out["hpCurrent"] = hp_cur
        out["hpMax"] = hp_max
    return out


def parse_hgss_save(
    sav_bytes: bytes,
    gamedata: dict[str, Any],
    box18_is_dead: bool = True,
) -> dict[str, Any]:
    if len(sav_bytes) < STORAGE_START + STORAGE_SIZE:
        raise ValueError("Archivo .sav demasiado pequeño o incompleto.")

    gen_part = get_active_partition(sav_bytes, 0, GENERAL_SIZE)
    sto_part = get_active_partition(sav_bytes, STORAGE_START, STORAGE_SIZE)

    gen_base = gen_part * PARTITION_SIZE
    sto_base = sto_part * PARTITION_SIZE + STORAGE_START

    magic = u32(sav_bytes, gen_base + GENERAL_SIZE - 8)
    if magic not in (MAGIC_INTL, MAGIC_KOR):
        raise ValueError("No es un archivo .sav válido de Pokémon HeartGold/SoulSilver.")

    general = sav_bytes[gen_base : gen_base + GENERAL_SIZE]
    storage = sav_bytes[sto_base : sto_base + STORAGE_SIZE]
    char_table = gamedata["gen4Chars"]

    trainer_name = decode_gen4_string(general, TRAINER_OFS, 16, char_table) or "Entrenador"
    johto_mask = general[TRAINER_OFS + 0x1A]
    game_clear = (general[TRAINER_OFS + 0x1D] & 1) == 1
    kanto_mask = general[TRAINER_OFS + 0x1F]
    hours = u16(general, TRAINER_OFS + 0x22)
    minutes = general[TRAINER_OFS + 0x24]

    badges: list[str] = []
    for i in range(8):
        if johto_mask & (1 << i):
            badges.append(f"johto_{i + 1}")
    if game_clear:
        badges.append("johto_league")
    for i in range(8):
        if kanto_mask & (1 << i):
            badges.append(f"kanto_{i + 1}")

    party_count = min(6, general[PARTY_COUNT_OFS])
    party: list[dict[str, Any]] = []
    for slot in range(party_count):
        ofs = PARTY_OFS + slot * SIZE_PARTY
        mon = parse_pk4_entity(general[ofs : ofs + SIZE_PARTY], True, "team", f"p{slot}", gamedata)
        if mon:
            party.append(mon)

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


def push_player_to_supabase(
    supabase_url: str,
    anon_key: str,
    room_id: str,
    player_id: str,
    parsed_save: dict[str, Any],
) -> dict[str, Any]:
    base_url = supabase_url.rstrip("/")
    encoded_room = urllib.parse.quote(room_id, safe="")
    get_url = f"{base_url}/rest/v1/locke_rooms?room_id=eq.{encoded_room}&select=room_id,state"

    headers = {
        "apikey": anon_key.strip(),
        "Accept": "application/json",
    }
    if anon_key.strip().startswith("eyJ"):
        headers["Authorization"] = f"Bearer {anon_key.strip()}"

    req = urllib.request.Request(get_url, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=12) as resp:
        rows = json.loads(resp.read().decode("utf-8"))

    now_ms = int(time.time() * 1000)
    if rows and isinstance(rows[0].get("state"), dict) and rows[0]["state"].get("players"):
        room_state = rows[0]["state"]
        room_state["isDemo"] = False
    else:
        room_state = {
            "version": 2,
            "isDemo": False,
            "resetEpoch": now_ms,
            "settingsUpdatedAt": now_ms,
            "settings": {"maxLives": 10},
            "players": {
                pid: {
                    **meta,
                    "badges": [],
                    "pokemon": [],
                    "lastSyncAt": None,
                    "updatedAt": now_ms,
                }
                for pid, meta in PLAYER_DEFAULTS.items()
            },
            "matches": [],
            "feed": [],
            "deletedIds": [],
        }

    p_meta = PLAYER_DEFAULTS[player_id]
    existing_player = room_state.get("players", {}).get(player_id, {})

    room_state.setdefault("players", {})[player_id] = {
        "id": player_id,
        "name": existing_player.get("name") or p_meta["name"],
        "avatar": existing_player.get("avatar") or p_meta["avatar"],
        "accent": existing_player.get("accent") or p_meta["accent"],
        "playTime": parsed_save["playTime"],
        "badges": parsed_save["badges"],
        "pokemon": parsed_save["allPokemon"],
        "lastSyncAt": now_ms,
        "updatedAt": now_ms,
    }

    post_url = f"{base_url}/rest/v1/locke_rooms"
    payload = json.dumps(
        {
            "room_id": room_id,
            "state": room_state,
            "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
    ).encode("utf-8")

    post_headers = {
        **headers,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    post_req = urllib.request.Request(post_url, data=payload, headers=post_headers, method="POST")
    with urllib.request.urlopen(post_req, timeout=12):
        pass

    return room_state
