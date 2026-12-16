"""
Build official Generation IV (HeartGold / SoulSilver) evolution data
for all 493 Pokemon (Gen 1-4) from PokeAPI CSV tables.
Outputs projects/hg-randomlocke/js/evolutions-data.js (window.HG_EVOLUTIONS).
"""

from __future__ import annotations

import csv
import io
import json
import urllib.request
from pathlib import Path

BASE_CSV = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "js" / "evolutions-data.js"


def fetch_csv(name: str) -> list[dict[str, str]]:
    url = f"{BASE_CSV}/{name}"
    req = urllib.request.Request(url, headers={"User-Agent": "hg-randomlocke-builder"})
    txt = urllib.request.urlopen(req, timeout=20).read().decode("utf-8")
    return list(csv.DictReader(io.StringIO(txt)))


def load_gamedata() -> dict:
    raw = (ROOT / "js" / "gamedata.js").read_text(encoding="utf-8")
    prefix = "window.HG_DATA = "
    body = raw[raw.index(prefix) + len(prefix) :].strip().rstrip(";")
    return json.loads(body)


def main() -> None:
    gd = load_gamedata()
    species_rows = fetch_csv("pokemon_species.csv")
    evo_rows = fetch_csv("pokemon_evolution.csv")
    item_names_rows = fetch_csv("item_names.csv")
    move_names_rows = fetch_csv("move_names.csv")

    item_es: dict[int, str] = {}
    item_en: dict[int, str] = {}
    for r in item_names_rows:
        iid = int(r["item_id"])
        lang = int(r["local_language_id"])
        if lang == 7:
            item_es[iid] = r["name"]
        elif lang == 9:
            item_en[iid] = r["name"]

    move_es: dict[int, str] = {}
    move_en: dict[int, str] = {}
    for r in move_names_rows:
        mid = int(r["move_id"])
        lang = int(r["local_language_id"])
        if lang == 7:
            move_es[mid] = r["name"]
        elif lang == 9:
            move_en[mid] = r["name"]

    def get_item_name(item_id_str: str) -> str:
        iid = int(item_id_str)
        return item_es.get(iid) or item_en.get(iid) or f"Objeto #{iid}"

    def get_move_name(move_id_str: str) -> str:
        mid = int(move_id_str)
        if mid < len(gd["movesEs"]) and gd["movesEs"][mid]:
            return gd["movesEs"][mid]
        return move_es.get(mid) or move_en.get(mid) or f"Mov. #{mid}"

    def get_species_name(sp_id: int) -> str:
        if 1 <= sp_id < len(gd["pokemon"]) and gd["pokemon"][sp_id]:
            return gd["pokemon"][sp_id]["name"]
        return f"#{sp_id}"

    # 1. Parent-child graph restricted strictly to Gen 1-4 (species 1..493)
    parent_of: dict[int, int] = {}
    children_of: dict[int, list[int]] = {i: [] for i in range(1, 494)}

    for r in species_rows:
        sid = int(r["id"])
        if sid > 493:
            continue
        prev = r["evolves_from_species_id"].strip()
        if prev:
            pid = int(prev)
            if 1 <= pid <= 493:
                parent_of[sid] = pid
                children_of[pid].append(sid)

    for pid in children_of:
        children_of[pid].sort()

    # 2. Evolution requirement strings per evolved_species_id (Gen 4 authentic)
    # Group candidate rows per species
    evo_candidates: dict[int, list[dict[str, str]]] = {}
    for r in evo_rows:
        eid = int(r["evolved_species_id"])
        if eid > 493:
            continue
        # Exclude Alolan/Galarian/Hisuian regional evolutions and Gen 6+ affection
        if r.get("region_id") or r.get("minimum_affection"):
            continue
        evo_candidates.setdefault(eid, []).append(r)

    def format_evo_req(eid: int, rows: list[dict[str, str]]) -> str:
        # Special Gen 4 overrides for clean Spanish clarity
        if eid == 292:  # Shedinja
            return "Nv. 20 (espacio libre + Poké Ball)"
        if eid == 350:  # Milotic in Gen 4 (Prism Scale was Gen 5)
            return "Subir nivel con Belleza alta"
        if eid in (462, 476):  # Magnezone / Probopass
            return "Subir nivel en zona magnética"
        if eid == 470:  # Leafeon
            return "Subir nivel junto a Roca Musgo"
        if eid == 471:  # Glaceon
            return "Subir nivel junto a Roca Hielo"
        if eid in (266, 268):  # Silcoon / Cascoon
            return "Nv. 7 (según personalidad)"
        if not rows:
            return "Evolución especial"

        # Pick best Gen 4 row (lowest version_group_id or default)
        def sort_key(row: dict[str, str]) -> tuple[int, int]:
            vg = int(row["version_group_id"]) if row.get("version_group_id") else 99
            is_def = 0 if row.get("is_default") == "1" else 1
            return (vg, is_def)

        rows_sorted = sorted(rows, key=sort_key)
        row = rows_sorted[0]

        trig = int(row["evolution_trigger_id"])
        min_lv = row.get("minimum_level", "").strip()
        trig_item = row.get("trigger_item_id", "").strip()
        held_item = row.get("held_item_id", "").strip()
        gender = row.get("gender_id", "").strip()  # 1=F, 2=M
        tod = row.get("time_of_day", "").strip()  # day / night
        known_move = row.get("known_move_id", "").strip()
        min_hap = row.get("minimum_happiness", "").strip()
        rel_stat = row.get("relative_physical_stats", "").strip()
        party_sp = row.get("party_species_id", "").strip()

        gender_tag = " (♀)" if gender == "1" else " (♂)" if gender == "2" else ""
        tod_tag = " (Día)" if tod == "day" else " (Noche)" if tod == "night" else ""

        if trig == 2:  # Trade
            if held_item:
                return f"Intercambio con {get_item_name(held_item)}"
            return "Intercambio"

        if trig == 3:  # Use item (Evolution stone)
            if trig_item:
                return f"Usar {get_item_name(trig_item)}{gender_tag}"
            return f"Usar objeto{gender_tag}"

        # Trigger 1: Level-up
        parts: list[str] = []
        if min_lv:
            parts.append(f"Nv. {min_lv}")
        else:
            parts.append("Subir nivel")

        if min_hap:
            parts = ["Amistad alta"]
        if held_item:
            parts.append(f"equipando {get_item_name(held_item)}")
        if known_move:
            parts.append(f"sabiendo {get_move_name(known_move)}")
        if party_sp:
            parts.append(f"con {get_species_name(int(party_sp))} en equipo")
        if rel_stat == "1":
            parts.append("(Ataque > Defensa)")
        elif rel_stat == "-1":
            parts.append("(Ataque < Defensa)")
        elif rel_stat == "0":
            parts.append("(Ataque = Defensa)")

        return " ".join(parts) + tod_tag + gender_tag

    # 3. Compute stage, totalStages, root, and full stage tree for every species 1..493
    def get_root(sid: int) -> int:
        cur = sid
        while cur in parent_of:
            cur = parent_of[cur]
        return cur

    def get_stage(sid: int) -> int:
        st = 1
        cur = sid
        while cur in parent_of:
            cur = parent_of[cur]
            st += 1
        return st

    def get_subtree_max_depth(root_id: int) -> int:
        ch = children_of.get(root_id, [])
        if not ch:
            return 1
        return 1 + max(get_subtree_max_depth(c) for c in ch)

    def collect_stages(root_id: int) -> list[list[int]]:
        stages: list[list[int]] = [[root_id]]
        s2 = children_of.get(root_id, [])
        if s2:
            stages.append(s2)
            s3: list[int] = []
            for c in s2:
                s3.extend(children_of.get(c, []))
            if s3:
                stages.append(s3)
        return stages

    evos_out: dict[str, dict] = {}
    for sid in range(1, 494):
        root_id = get_root(sid)
        stage = get_stage(sid)
        total_stages = get_subtree_max_depth(root_id)
        next_list = []
        for cid in children_of.get(sid, []):
            req_str = format_evo_req(cid, evo_candidates.get(cid, []))
            next_list.append({"to": cid, "req": req_str})
        prev_id = parent_of.get(sid)
        prev_req = format_evo_req(sid, evo_candidates.get(sid, [])) if prev_id else None

        evos_out[str(sid)] = {
            "stage": stage,
            "total": total_stages,
            "stages": collect_stages(root_id),
            "prev": {"from": prev_id, "req": prev_req} if prev_id else None,
            "next": next_list,
        }

    header = "// Auto-generated by tools/build_evolutions.py from official Generation IV evolution tables.\n"
    OUT_FILE.write_text(
        header + "window.HG_EVOLUTIONS = " + json.dumps(evos_out, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes) for {len(evos_out)} species.")

    # Spot-check key Gen 4 species
    checks = [1, 131, 133, 175, 212, 240, 270, 280, 281, 328, 342, 349, 361, 374, 442, 458]
    for cid in checks:
        e = evos_out[str(cid)]
        print(f"  #{cid:3d} {get_species_name(cid):12s} | Etapa {e['stage']}/{e['total']} | next={e['next']}")


if __name__ == "__main__":
    main()
