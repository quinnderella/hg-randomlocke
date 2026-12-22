/**
 * Pokemon Showdown team formatter and parser (Gen 4 compatible).
 * Supports exporting active party sets with real levels or normalized level caps,
 * and importing Showdown text blocks in English or Spanish.
 */
(function () {
  "use strict";

  function normalizeKey(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function buildLookupIndexes() {
    const d = window.HG_DATA;
    if (!d || d._indexes) return d && d._indexes;

    const speciesByKey = {};
    for (let i = 1; i < d.pokemon.length; i++) {
      const p = d.pokemon[i];
      if (!p) continue;
      speciesByKey[normalizeKey(p.name)] = i;
      speciesByKey[normalizeKey(p.nameEs)] = i;
    }

    const moveByKey = {};
    for (let i = 1; i < d.movesEn.length; i++) {
      if (d.movesEn[i]) moveByKey[normalizeKey(d.movesEn[i])] = i;
      if (d.movesEs[i]) moveByKey[normalizeKey(d.movesEs[i])] = i;
    }

    const abilityByKey = {};
    for (let i = 1; i < d.abilitiesEn.length; i++) {
      if (d.abilitiesEn[i]) abilityByKey[normalizeKey(d.abilitiesEn[i])] = i;
      if (d.abilitiesEs[i]) abilityByKey[normalizeKey(d.abilitiesEs[i])] = i;
    }

    const itemByKey = {};
    for (let i = 1; i < d.itemsEn.length; i++) {
      if (d.itemsEn[i]) itemByKey[normalizeKey(d.itemsEn[i])] = i;
      if (d.itemsEs[i]) itemByKey[normalizeKey(d.itemsEs[i])] = i;
    }

    const natureByKey = {};
    for (let i = 0; i < d.naturesEn.length; i++) {
      if (d.naturesEn[i]) natureByKey[normalizeKey(d.naturesEn[i])] = i;
      if (d.naturesEs[i]) natureByKey[normalizeKey(d.naturesEs[i])] = i;
    }

    d._indexes = { speciesByKey, moveByKey, abilityByKey, itemByKey, natureByKey };
    return d._indexes;
  }

  function formatSingleMon(mon, options) {
    if (!mon || mon.isEgg) return "";
    const d = window.HG_DATA;
    const opts = options || {};
    const sp = d.pokemon[mon.speciesId];
    if (!sp) return "";

    const spName = sp.name;
    const nick = (mon.nickname || "").trim();
    const hasCustomNick =
      nick &&
      normalizeKey(nick) !== normalizeKey(sp.name) &&
      normalizeKey(nick) !== normalizeKey(sp.nameEs);

    let header = hasCustomNick ? `${nick} (${spName})` : spName;
    if (mon.gender === "M" || mon.gender === "F") {
      header += ` (${mon.gender})`;
    }

    const itemName =
      mon.itemId && d.itemsEn[mon.itemId] && mon.itemId > 0
        ? d.itemsEn[mon.itemId]
        : mon.itemCustom || "";
    if (itemName && itemName !== "None" && itemName !== "Ninguno") {
      header += ` @ ${itemName}`;
    }

    const lines = [header];

    const abilityName =
      mon.abilityId && d.abilitiesEn[mon.abilityId]
        ? d.abilitiesEn[mon.abilityId]
        : sp.abilities && sp.abilities[0]
        ? d.abilitiesEn[sp.abilities[0]]
        : "";
    if (abilityName && abilityName !== "None") {
      lines.push(`Ability: ${abilityName}`);
    }

    const exportLevel = opts.forceLevel
      ? Number(opts.forceLevel)
      : opts.capLevel && mon.level > opts.capLevel
      ? Number(opts.capLevel)
      : Number(mon.level || 50);
    lines.push(`Level: ${exportLevel}`);

    if (mon.shiny) {
      lines.push("Shiny: Yes");
    }

    if (mon.evs) {
      const evParts = [];
      const map = [
        ["hp", "HP"],
        ["atk", "Atk"],
        ["def", "Def"],
        ["spa", "SpA"],
        ["spd", "SpD"],
        ["spe", "Spe"],
      ];
      for (const [k, label] of map) {
        if (mon.evs[k] > 0) evParts.push(`${mon.evs[k]} ${label}`);
      }
      if (evParts.length > 0) lines.push(`EVs: ${evParts.join(" / ")}`);
    }

    if (typeof mon.natureId === "number" && d.naturesEn[mon.natureId]) {
      lines.push(`${d.naturesEn[mon.natureId]} Nature`);
    }

    if (mon.ivs) {
      const ivParts = [];
      const map = [
        ["hp", "HP"],
        ["atk", "Atk"],
        ["def", "Def"],
        ["spa", "SpA"],
        ["spd", "SpD"],
        ["spe", "Spe"],
      ];
      for (const [k, label] of map) {
        if (typeof mon.ivs[k] === "number" && mon.ivs[k] !== 31) {
          ivParts.push(`${mon.ivs[k]} ${label}`);
        }
      }
      if (ivParts.length > 0) lines.push(`IVs: ${ivParts.join(" / ")}`);
    }

    const moveIds = Array.isArray(mon.moves) ? mon.moves : [];
    let moveCount = 0;
    for (const m of moveIds) {
      const mName = typeof m === "number" ? d.movesEn[m] : String(m || "").trim();
      if (mName && mName !== "None") {
        lines.push(`- ${mName}`);
        moveCount++;
      }
    }
    if (moveCount === 0) {
      lines.push("- Tackle");
    }

    return lines.join("\n");
  }

  function exportTeam(partyList, options) {
    return (partyList || [])
      .slice(0, 6)
      .map((m) => formatSingleMon(m, options))
      .filter(Boolean)
      .join("\n\n");
  }

  function parseTeam(text) {
    const idx = buildLookupIndexes();
    const blocks = String(text || "")
      .trim()
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);

    const parsed = [];
    for (const block of blocks) {
      const lines = block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) continue;

      let first = lines[0];
      let itemId = 0;
      if (first.includes(" @ ")) {
        const parts = first.split(" @ ");
        first = parts[0].trim();
        const itemKey = normalizeKey(parts.slice(1).join(" @ "));
        itemId = idx.itemByKey[itemKey] || 0;
      }

      let gender = "N";
      if (/\(M\)\s*$/i.test(first)) {
        gender = "M";
        first = first.replace(/\s*\(M\)\s*$/i, "").trim();
      } else if (/\(F\)\s*$/i.test(first)) {
        gender = "F";
        first = first.replace(/\s*\(F\)\s*$/i, "").trim();
      }

      let speciesId = 0;
      let nickname = "";
      const parenMatch = first.match(/^(.*)\(([^)]+)\)$/);
      if (parenMatch) {
        const candidateSpecies = idx.speciesByKey[normalizeKey(parenMatch[2])];
        if (candidateSpecies) {
          speciesId = candidateSpecies;
          nickname = parenMatch[1].trim();
        }
      }
      if (!speciesId) {
        speciesId = idx.speciesByKey[normalizeKey(first)] || 0;
        nickname = first;
      }
      if (!speciesId) continue;

      let level = 50;
      let shiny = false;
      let abilityId = 0;
      let natureId = 0;
      const moves = [];

      for (let i = 1; i < lines.length; i++) {
        const ln = lines[i];
        if (/^Ability:/i.test(ln)) {
          const val = ln.replace(/^Ability:\s*/i, "");
          abilityId = idx.abilityByKey[normalizeKey(val)] || 0;
        } else if (/^Level:/i.test(ln)) {
          level = Math.max(1, Math.min(100, parseInt(ln.replace(/^Level:\s*/i, ""), 10) || 50));
        } else if (/^Shiny:\s*Yes/i.test(ln)) {
          shiny = true;
        } else if (/Nature$/i.test(ln)) {
          const nVal = ln.replace(/\s*Nature$/i, "");
          if (typeof idx.natureByKey[normalizeKey(nVal)] === "number") {
            natureId = idx.natureByKey[normalizeKey(nVal)];
          }
        } else if (ln.startsWith("-")) {
          const mVal = ln.replace(/^-\s*/, "").split("/")[0].trim();
          const mId = idx.moveByKey[normalizeKey(mVal)];
          if (mId && moves.length < 4) moves.push(mId);
        }
      }

      const spMeta = window.HG_DATA.pokemon[speciesId];
      parsed.push({
        uid: `sd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        speciesId,
        nickname: nickname || spMeta.name,
        level,
        shiny,
        gender,
        natureId,
        abilityId: abilityId || (spMeta.abilities && spMeta.abilities[0]) || 0,
        itemId,
        moves,
        route: "Importado Showdown",
        status: "team",
      });
    }
    return parsed;
  }

  window.HG_SHOWDOWN = {
    exportTeam,
    parseTeam,
    normalizeKey,
  };
})();
