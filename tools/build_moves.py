"""
Build compact, exact Gen 4 (HeartGold/SoulSilver) move metadata in Spanish
(js/moves-data.js) for all 467 Gen 1-4 moves directly from PokeAPI official CSVs,
rolling back post-Gen 4 stat/type changes via move_changelog.csv.
"""

from __future__ import annotations

import csv
import io
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"

TYPE_ID_TO_KEY = {
    1: "normal",
    2: "fighting",
    3: "flying",
    4: "poison",
    5: "ground",
    6: "rock",
    7: "bug",
    8: "ghost",
    9: "steel",
    10: "fire",
    11: "water",
    12: "grass",
    13: "electric",
    14: "psychic",
    15: "ice",
    16: "dragon",
    17: "dark",
    18: "normal",  # Fairy did not exist in Gen 4
}

DAMAGE_CLASS_MAP = {
    1: "status",
    2: "physical",
    3: "special",
}


def fetch_csv(name: str) -> list[dict[str, str]]:
    url = f"{CSV_BASE}/{name}"
    req = urllib.request.Request(url, headers={"User-Agent": "HGRandomlocke/1.2"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def main() -> None:
    print("Downloading PokeAPI CSVs...")
    moves_rows = fetch_csv("moves.csv")
    changelog_rows = fetch_csv("move_changelog.csv")
    flavor_rows = fetch_csv("move_flavor_text.csv")

    # Base move stats (modern values) for Gen 1-4 moves (id 1..467)
    moves: dict[int, dict] = {}
    for r in moves_rows:
        mid = int(r["id"])
        if mid < 1 or mid > 467:
            continue
        moves[mid] = {
            "t": TYPE_ID_TO_KEY.get(int(r["type_id"]), "normal"),
            "c": DAMAGE_CLASS_MAP.get(int(r["damage_class_id"]), "status"),
            "pw": int(r["power"]) if r["power"] else None,
            "ac": int(r["accuracy"]) if r["accuracy"] else None,
            "pp": int(r["pp"]) if r["pp"] else None,
            "pr": int(r["priority"]) if r["priority"] else 0,
            "d": "",
        }

    # Roll back changes introduced AFTER Gen 4 (version_group_id > 10: Black/White = 11+)
    # Apply from newest to oldest so the earliest post-Gen4 change restores exact Gen 4 stats!
    post_gen4 = [
        r for r in changelog_rows
        if r["move_id"].isdigit() and 1 <= int(r["move_id"]) <= 467
        and r["changed_in_version_group_id"].isdigit()
        and int(r["changed_in_version_group_id"]) >= 11
    ]
    post_gen4.sort(key=lambda r: int(r["changed_in_version_group_id"]), reverse=True)
    for r in post_gen4:
        mid = int(r["move_id"])
        m = moves.get(mid)
        if not m:
            continue
        if r.get("type_id"):
            m["t"] = TYPE_ID_TO_KEY.get(int(r["type_id"]), m["t"])
        if r.get("power"):
            m["pw"] = int(r["power"])
        if r.get("accuracy"):
            m["ac"] = int(r["accuracy"])
        if r.get("pp"):
            m["pp"] = int(r["pp"])

    # Spanish flavor text (language_id = 7), prioritizing HGSS (10), Pt (9), DP (8), BW (11), B2W2 (14), XY (15), ORAS (16), SM (17), SwSh (20)
    vg_priority = {10: 0, 9: 1, 8: 2, 11: 3, 14: 4, 15: 5, 16: 6, 17: 7, 18: 8, 20: 9}
    best_flavor: dict[int, tuple[int, str]] = {}
    for r in flavor_rows:
        if r.get("language_id") != "7":
            continue
        mid = int(r["move_id"])
        if mid not in moves:
            continue
        vg = int(r["version_group_id"])
        prio = vg_priority.get(vg, 100 + vg)
        txt = " ".join(r["flavor_text"].replace("\n", " ").replace("\r", " ").replace("\f", " ").split())
        if not txt:
            continue
        if mid not in best_flavor or prio < best_flavor[mid][0]:
            best_flavor[mid] = (prio, txt)

    for mid, (_, txt) in best_flavor.items():
        moves[mid]["d"] = txt

    missing_desc = [mid for mid, m in moves.items() if not m["d"]]
    print(f"Built {len(moves)} Gen 4 moves ({len(missing_desc)} missing Spanish desc).")

    out_path = ROOT / "js" / "moves-data.js"
    compact = json.dumps({str(k): v for k, v in sorted(moves.items())}, ensure_ascii=False, separators=(",", ":"))
    out_path.write_text(f"window.HG_MOVES = {compact};\n", encoding="utf-8")
    print(f"Wrote {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
