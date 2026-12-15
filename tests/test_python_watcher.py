import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "watcher"))

from sav_sync import (  # noqa: E402
    BLOCK_POSITION,
    SIZE_PARTY,
    SIZE_STORED,
    _calc_pk4_checksum,
    _crypt_array,
    load_embedded_gamedata,
    parse_hgss_save,
)

BLOCK_POSITION_INVERT = [
    0, 1, 2, 4, 3, 5, 6, 7,
    12, 18, 13, 19, 8, 10, 14, 20,
    16, 22, 9, 11, 15, 21, 17, 23,
    0, 1, 2, 4, 3, 5, 6, 7,
]


def encrypt_pk4(plain: bytearray) -> bytes:
    buf = bytearray(plain)
    pv = struct.unpack_from("<I", buf, 0)[0]
    chk = _calc_pk4_checksum(buf)
    struct.pack_into("<H", buf, 6, chk)
    sv = BLOCK_POSITION_INVERT[(pv >> 13) & 31]
    copy = bytes(buf[8:SIZE_STORED])
    for i in range(4):
        src_block = BLOCK_POSITION[sv * 4 + i]
        buf[8 + i * 32 : 8 + (i + 1) * 32] = copy[src_block * 32 : (src_block + 1) * 32]
    _crypt_array(buf, 8, SIZE_STORED, chk)
    if len(buf) >= SIZE_PARTY:
        _crypt_array(buf, SIZE_STORED, SIZE_PARTY, pv)
    return bytes(buf)


def encode_g4(text: str, table: list[str]) -> list[int]:
    return [table.index(ch) for ch in text] + [0xFFFF]


gd = load_embedded_gamedata(ROOT / "js")
sav = bytearray(0x80000)

# Active block at primary (0x00000)
struct.pack_into("<I", sav, 0xF628 - 0x14, 10)
struct.pack_into("<I", sav, 0xF628 - 0x08, 0x20060623)
struct.pack_into("<I", sav, 0xF700 + 0x12310 - 0x14, 10)
struct.pack_into("<I", sav, 0xF700 + 0x12310 - 0x08, 0x20060623)
struct.pack_into("<I", sav, 0x40000 + 0xF628 - 0x14, 0xFFFFFFFF)
struct.pack_into("<I", sav, 0x40000 + 0xF700 + 0x12310 - 0x14, 0xFFFFFFFF)

for i, code in enumerate(encode_g4("Berzek", gd["gen4Chars"])):
    struct.pack_into("<H", sav, 0x64 + i * 2, code)
sav[0x64 + 0x1A] = 0b00000011  # 2 badges

# 1 Party mon: Tyranitar #248, Lv 18, HP 49/58
sav[0x94] = 1
p1 = bytearray(SIZE_PARTY)
struct.pack_into("<I", p1, 0x00, 0x23456789)
struct.pack_into("<H", p1, 0x08, 248)
struct.pack_into("<H", p1, 0x0A, 234)
p1[0x15] = 45
struct.pack_into("<H", p1, 0x28, 157)
struct.pack_into("<I", p1, 0x38, 0x3FFFFFFF)
for i, code in enumerate(encode_g4("Godzilla", gd["gen4Chars"])):
    struct.pack_into("<H", p1, 0x48 + i * 2, code)
p1[0x8C] = 18
struct.pack_into("<H", p1, 0x8E, 49)
struct.pack_into("<H", p1, 0x90, 58)
sav[0x98 : 0x98 + SIZE_PARTY] = encrypt_pk4(p1)

# 1 Dead mon in Box 18 (index 17) without even renaming the box!
dead_p = bytearray(SIZE_STORED)
struct.pack_into("<I", dead_p, 0x00, 0x99887766)
struct.pack_into("<H", dead_p, 0x08, 282)
struct.pack_into("<I", dead_p, 0x10, 3375)
struct.pack_into("<I", dead_p, 0x38, 0x3FFFFFFF)
for i, code in enumerate(encode_g4("Valquiria", gd["gen4Chars"])):
    struct.pack_into("<H", dead_p, 0x48 + i * 2, code)
box18_ofs = 0xF700 + 17 * 0x1000
sav[box18_ofs : box18_ofs + SIZE_STORED] = encrypt_pk4(dead_p)

parsed = parse_hgss_save(bytes(sav), gd, box18_is_dead=True)
assert parsed["trainerName"] == "Berzek"
assert parsed["badges"] == ["johto_1", "johto_2"]
assert len(parsed["party"]) == 1
assert parsed["party"][0]["nickname"] == "Godzilla"
assert parsed["party"][0]["hpCurrent"] == 49
assert parsed["party"][0]["hpMax"] == 58
assert len(parsed["dead"]) == 1
assert parsed["dead"][0]["nickname"] == "Valquiria"
print("PYTHON MELONDS WATCHER PARSER TEST PASSED!")
