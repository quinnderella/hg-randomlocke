#!/usr/bin/env python3
"""
Builds js/gamedata.js for the HeartGold Randomlocke Dashboard using official
Generation IV data tables from PKHeX (Species 1..493, Moves 1..467,
Abilities 1..123, Items 0..536, Natures 0..24, HGSS Locations, PersonalInfo4,
and Gen 4 character decoding table).
"""

import json
import re
import urllib.request
from pathlib import Path

BASE_RAW = "https://raw.githubusercontent.com/kwsch/PKHeX/master/PKHeX.Core"
OUT_FILE = Path(__file__).resolve().parent.parent / "js" / "gamedata.js"


def fetch_text(rel_path: str) -> str:
    url = f"{BASE_RAW}/{rel_path}"
    req = urllib.request.Request(url, headers={"User-Agent": "hg-randomlocke-builder/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8-sig")


def fetch_bytes(rel_path: str) -> bytes:
    url = f"{BASE_RAW}/{rel_path}"
    req = urllib.request.Request(url, headers={"User-Agent": "hg-randomlocke-builder/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def lines(text: str) -> list[str]:
    return [line.rstrip("\r\n") for line in text.splitlines()]


def extract_gen4_char_table(cs_source: str) -> list[str]:
    start = cs_source.index("TableINT =>")
    block_start = cs_source.index("[", start)
    block_end = cs_source.index("];", block_start)
    body = cs_source[block_start + 1 : block_end]

    chars: list[str] = []
    # Strip line comments first
    clean_lines = []
    for ln in body.splitlines():
        idx = ln.find("//")
        if idx != -1:
            ln = ln[:idx]
        clean_lines.append(ln)
    joined = " ".join(clean_lines)

    token_re = re.compile(r"'(?:\\u[0-9a-fA-F]{4}|\\.|[^'\\])'|\bNUL\b|\bEMP\b")
    for tok in token_re.findall(joined):
        if tok in ("NUL", "EMP"):
            chars.append("")
        else:
            inner = tok[1:-1]
            if inner.startswith("\\u"):
                chars.append(chr(int(inner[2:], 16)))
            elif inner.startswith("\\"):
                escapes = {"'": "'", "\\": "\\", "0": "", "n": "\n", "r": "\r", "t": "\t"}
                chars.append(escapes.get(inner[1], inner[1]))
            else:
                chars.append(inner)
    return chars


def main() -> None:
    print("Fetching PKHeX Generation IV resources...")
    species_en = lines(fetch_text("Resources/text/other/en/text_Species_en.txt"))[:494]
    species_es = lines(fetch_text("Resources/text/other/es/text_Species_es.txt"))[:494]

    moves_en = lines(fetch_text("Resources/text/other/en/text_Moves_en.txt"))[:468]
    moves_es = lines(fetch_text("Resources/text/other/es/text_Moves_es.txt"))[:468]

    abilities_en = lines(fetch_text("Resources/text/other/en/text_Abilities_en.txt"))[:124]
    abilities_es = lines(fetch_text("Resources/text/other/es/text_Abilities_es.txt"))[:124]

    items_en = lines(fetch_text("Resources/text/items/text_Items_en.txt"))[:537]
    items_es = lines(fetch_text("Resources/text/items/text_Items_es.txt"))[:537]

    natures_en = lines(fetch_text("Resources/text/other/en/text_Natures_en.txt"))[:25]
    natures_es = lines(fetch_text("Resources/text/other/es/text_Natures_es.txt"))[:25]

    types_es = lines(fetch_text("Resources/text/other/es/text_Types_es.txt"))[:18]
    types_en = lines(fetch_text("Resources/text/other/en/text_Types_en.txt"))[:18]

    loc_0_es = lines(fetch_text("Resources/text/locations/gen4/text_hgss_00000_es.txt"))
    loc_2_es = lines(fetch_text("Resources/text/locations/gen4/text_hgss_02000_es.txt"))
    loc_3_es = lines(fetch_text("Resources/text/locations/gen4/text_hgss_03000_es.txt"))

    personal_hgss = fetch_bytes("Resources/byte/personal/personal_hgss")
    char_cs = fetch_text("PKM/Strings/StringConverter4Util.cs")
    char_table = extract_gen4_char_table(char_cs)
    print(f"Extracted {len(char_table)} Gen 4 characters.")

    # Parse PersonalInfo4 (44 bytes per entry, indices 0..493)
    # Note: In Gen 4 type IDs:
    # 0 Normal, 1 Fighting, 2 Flying, 3 Poison, 4 Ground, 5 Rock, 6 Bug, 7 Ghost, 8 Steel,
    # 9 ??? (Curse), 10 Fire, 11 Water, 12 Grass, 13 Electric, 14 Psychic, 15 Ice, 16 Dragon, 17 Dark.
    # Notice PKHeX text_Types has 17 types without index 9 '???', so let's verify exact Gen 4 type ID mapping!
    gen4_type_map = {
        0: "normal",
        1: "fighting",
        2: "flying",
        3: "poison",
        4: "ground",
        5: "rock",
        6: "bug",
        7: "ghost",
        8: "steel",
        9: "fire",
        10: "water",
        11: "grass",
        12: "electric",
        13: "psychic",
        14: "ice",
        15: "dragon",
        16: "dark",
    }

    pokemon_meta = [None]  # 1-indexed up to 493
    entry_size = 0x2C
    for sp_id in range(1, 494):
        ofs = sp_id * entry_size
        chunk = personal_hgss[ofs : ofs + entry_size]
        hp, atk, dfn, spe, spa, spd = chunk[0], chunk[1], chunk[2], chunk[3], chunk[4], chunk[5]
        t1 = gen4_type_map.get(chunk[6], "normal")
        t2 = gen4_type_map.get(chunk[7], t1)
        growth = chunk[0x13]
        ab1, ab2 = chunk[0x16], chunk[0x17]
        types = [t1] if t1 == t2 else [t1, t2]
        bst = hp + atk + dfn + spe + spa + spd
        pokemon_meta.append(
            {
                "id": sp_id,
                "name": species_en[sp_id],
                "nameEs": species_es[sp_id],
                "types": types,
                "growth": growth,
                "bst": bst,
                "abilities": [ab1] if ab1 == ab2 else [ab1, ab2],
            }
        )

    locations_map = {}
    for idx, val in enumerate(loc_0_es):
        if val and not val.startswith("[") and val != "----------":
            locations_map[str(idx)] = val
    for idx, val in enumerate(loc_2_es):
        if val and not val.startswith("[") and val != "----------":
            locations_map[str(2000 + idx)] = val
    for idx, val in enumerate(loc_3_es):
        if val and not val.startswith("[") and val != "----------":
            locations_map[str(3000 + idx)] = val

    payload = {
        "pokemon": pokemon_meta,
        "movesEn": moves_en,
        "movesEs": moves_es,
        "abilitiesEn": abilities_en,
        "abilitiesEs": abilities_es,
        "itemsEn": items_en,
        "itemsEs": items_es,
        "naturesEn": natures_en,
        "naturesEs": natures_es,
        "locationsEs": locations_map,
        "gen4Chars": char_table,
        "typesInfo": {
            "normal": {"es": "Normal", "color": "#9ca3af"},
            "fighting": {"es": "Lucha", "color": "#dc2626"},
            "flying": {"es": "Volador", "color": "#60a5fa"},
            "poison": {"es": "Veneno", "color": "#a855f7"},
            "ground": {"es": "Tierra", "color": "#d97706"},
            "rock": {"es": "Roca", "color": "#b45309"},
            "bug": {"es": "Bicho", "color": "#84cc16"},
            "ghost": {"es": "Fantasma", "color": "#7c3aed"},
            "steel": {"es": "Acero", "color": "#64748b"},
            "fire": {"es": "Fuego", "color": "#f97316"},
            "water": {"es": "Agua", "color": "#3b82f6"},
            "grass": {"es": "Planta", "color": "#22c55e"},
            "electric": {"es": "Eléctrico", "color": "#eab308"},
            "psychic": {"es": "Psíquico", "color": "#ec4899"},
            "ice": {"es": "Hielo", "color": "#06b6d4"},
            "dragon": {"es": "Dragón", "color": "#6366f1"},
            "dark": {"es": "Siniestro", "color": "#52525b"},
            "unknown": {"es": "???", "color": "#6b7280"},
        },
    }

    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    js_content = (
        "// Auto-generated by tools/build_gamedata.py from official Generation IV tables.\n"
        "window.HG_DATA = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    OUT_FILE.write_text(js_content, encoding="utf-8")
    print(f"Wrote {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes)")
    # Sanity check Bulbasaur, Charizard, Totodile, Ho-Oh, Garchomp
    for test_id in (1, 6, 158, 250, 445):
        p = pokemon_meta[test_id]
        print(f"  #{p['id']} {p['name']} -> types={p['types']} growth={p['growth']} bst={p['bst']}")


if __name__ == "__main__":
    main()
