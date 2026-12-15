/**
 * Generation IV (HeartGold / SoulSilver) Type Effectiveness Engine.
 * Exact 17-type rules:
 * - No Fairy type (Gen 6+)
 * - Steel resists Ghost (0.5x) and Dark (0.5x) in Gen 4
 * Supports single/dual-type defense, multi-move offensive coverage,
 * live team defensive analysis, and 17x17 matrix queries.
 */
(function () {
  "use strict";

  const TYPE_ORDER = [
    "normal",
    "fire",
    "water",
    "electric",
    "grass",
    "ice",
    "fighting",
    "poison",
    "ground",
    "flying",
    "psychic",
    "bug",
    "rock",
    "ghost",
    "dragon",
    "dark",
    "steel",
  ];

  const TYPE_SHORT = {
    normal: "NOR",
    fire: "FUE",
    water: "AGU",
    electric: "ELE",
    grass: "PLA",
    ice: "HIE",
    fighting: "LUC",
    poison: "VEN",
    ground: "TIE",
    flying: "VOL",
    psychic: "PSI",
    bug: "BIC",
    rock: "ROC",
    ghost: "FAN",
    dragon: "DRA",
    dark: "SIN",
    steel: "ACE",
  };

  // Attacking type -> { defendingType: multiplier } (only non-1x stored)
  const CHART_GEN4 = {
    normal: { rock: 0.5, steel: 0.5, ghost: 0 },
    fire: { grass: 2, ice: 2, bug: 2, steel: 2, fire: 0.5, water: 0.5, rock: 0.5, dragon: 0.5 },
    water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
    electric: { water: 2, flying: 2, electric: 0.5, grass: 0.5, dragon: 0.5, ground: 0 },
    grass: { water: 2, ground: 2, rock: 2, fire: 0.5, grass: 0.5, poison: 0.5, flying: 0.5, bug: 0.5, dragon: 0.5, steel: 0.5 },
    ice: { grass: 2, ground: 2, flying: 2, dragon: 2, fire: 0.5, water: 0.5, ice: 0.5, steel: 0.5 },
    fighting: { normal: 2, ice: 2, rock: 2, dark: 2, steel: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, ghost: 0 },
    poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0 },
    ground: { fire: 2, electric: 2, poison: 2, rock: 2, steel: 2, grass: 0.5, bug: 0.5, flying: 0 },
    flying: { grass: 2, fighting: 2, bug: 2, electric: 0.5, rock: 0.5, steel: 0.5 },
    psychic: { fighting: 2, poison: 2, psychic: 0.5, steel: 0.5, dark: 0 },
    bug: { grass: 2, psychic: 2, dark: 2, fire: 0.5, fighting: 0.5, poison: 0.5, flying: 0.5, ghost: 0.5, steel: 0.5 },
    rock: { fire: 2, ice: 2, flying: 2, bug: 2, fighting: 0.5, ground: 0.5, steel: 0.5 },
    ghost: { psychic: 2, ghost: 2, dark: 0.5, steel: 0.5, normal: 0 },
    dragon: { dragon: 2, steel: 0.5 },
    dark: { psychic: 2, ghost: 2, fighting: 0.5, dark: 0.5, steel: 0.5 },
    steel: { ice: 2, rock: 2, fire: 0.5, water: 0.5, electric: 0.5, steel: 0.5 },
  };

  // Notable Gen 4 defensive ability notes (abilityId from HG_DATA.abilitiesEs)
  const DEFENSIVE_ABILITY_NOTES = {
    10: { label: "Absorbe Elec", note: "Inmune a Eléctrico (recupera PS)" },
    11: { label: "Absorbe Agua", note: "Inmune a Agua (recupera PS)" },
    18: { label: "Absorbe Fuego", note: "Inmune a Fuego (potencia Fuego)" },
    25: { label: "Superguarda", note: "Solo recibe daño de golpes Súper Eficaces (×2 / ×4)" },
    26: { label: "Levitación", note: "Inmune a Tierra (×0)" },
    47: { label: "Sebo", note: "Reduce a la mitad daño de Fuego y Hielo (×½)" },
    85: { label: "Ignífugo", note: "Reduce a la mitad daño de Fuego (×½)" },
    87: { label: "Piel Seca", note: "Inmune a Agua, pero débil ×1.25 extra a Fuego" },
    78: { label: "Electromotor", note: "Inmune a Eléctrico (+1 Velocidad)" },
    111: { label: "Filtro", note: "Reduce 25% el daño de ataques Súper Eficaces" },
    116: { label: "Roca Sólida", note: "Reduce 25% el daño de ataques Súper Eficaces" },
  };

  function getMultiplier(atkType, defType) {
    const row = CHART_GEN4[atkType];
    if (!row) return 1;
    return Object.prototype.hasOwnProperty.call(row, defType) ? row[defType] : 1;
  }

  function getDualMultiplier(atkType, defTypes) {
    const list = (defTypes || []).filter((t) => TYPE_ORDER.includes(t));
    if (!list.length) return 1;
    let mult = 1;
    for (const dt of list) {
      mult *= getMultiplier(atkType, dt);
    }
    return mult;
  }

  /**
   * Compute defensive profile for 1 or 2 defending types.
   */
  function computeDefense(defTypes) {
    const clean = [...new Set((defTypes || []).filter((t) => TYPE_ORDER.includes(t)))].slice(0, 2);
    const groups = { x4: [], x2: [], x1: [], x05: [], x025: [], x0: [] };
    const byAtk = {};

    for (const atk of TYPE_ORDER) {
      const m = getDualMultiplier(atk, clean);
      byAtk[atk] = m;
      if (m === 0) groups.x0.push(atk);
      else if (m >= 4) groups.x4.push(atk);
      else if (m === 2) groups.x2.push(atk);
      else if (m === 0.5) groups.x05.push(atk);
      else if (m <= 0.25) groups.x025.push(atk);
      else groups.x1.push(atk);
    }

    return { types: clean, groups, byAtk };
  }

  /**
   * Compute offensive coverage for 1..4 attacking move types.
   * For each defending mono-type, picks the best multiplier among selected attack types.
   */
  function computeOffense(atkTypes) {
    const clean = [...new Set((atkTypes || []).filter((t) => TYPE_ORDER.includes(t)))].slice(0, 4);
    const groups = { x2: [], x1: [], x05: [], x0: [] };
    const byDef = {};

    if (!clean.length) {
      return { types: clean, groups, byDef, superCount: 0, neutralOrBetterCount: 0 };
    }

    for (const def of TYPE_ORDER) {
      let best = -1;
      let bestAtk = clean[0];
      for (const atk of clean) {
        const m = getMultiplier(atk, def);
        if (m > best) {
          best = m;
          bestAtk = atk;
        }
      }
      byDef[def] = { mult: best, bestAtk };
      if (best >= 2) groups.x2.push(def);
      else if (best === 1) groups.x1.push(def);
      else if (best > 0) groups.x05.push(def);
      else groups.x0.push(def);
    }

    return {
      types: clean,
      groups,
      byDef,
      superCount: groups.x2.length,
      neutralOrBetterCount: groups.x2.length + groups.x1.length,
    };
  }

  /**
   * Analyze a player's active team (up to 6 Pokemon) defensively across all 17 attacking types.
   */
  function analyzeTeamDefense(partyPokemon, pokemonTable) {
    const members = (partyPokemon || []).slice(0, 6).map((mon) => {
      const sp = (pokemonTable && pokemonTable[mon.speciesId]) || null;
      return {
        mon,
        species: sp,
        types: sp ? sp.types : [],
      };
    });

    const rows = TYPE_ORDER.map((atk) => {
      let weakCount = 0;
      let quadWeakCount = 0;
      let resistCount = 0;
      let immuneCount = 0;
      const cells = members.map((m) => {
        const mult = m.types.length ? getDualMultiplier(atk, m.types) : 1;
        if (mult === 0) immuneCount++;
        else if (mult >= 4) {
          weakCount++;
          quadWeakCount++;
        } else if (mult >= 2) {
          weakCount++;
        } else if (mult < 1) {
          resistCount++;
        }
        return mult;
      });
      const safeCount = resistCount + immuneCount;
      const score = safeCount - weakCount - quadWeakCount * 0.5;
      return {
        atk,
        cells,
        weakCount,
        quadWeakCount,
        resistCount,
        immuneCount,
        safeCount,
        score,
        isDanger: weakCount >= 2 && safeCount === 0 || weakCount >= 3,
      };
    });

    const dangers = rows.filter((r) => r.isDanger).sort((a, b) => b.weakCount - a.weakCount || a.safeCount - b.safeCount);
    const safest = rows.filter((r) => r.safeCount >= 2 && r.weakCount === 0).sort((a, b) => b.safeCount - a.safeCount);

    return { members, rows, dangers, safest };
  }

  function formatMultiplier(m) {
    if (m === 0) return "×0";
    if (m === 0.25) return "×¼";
    if (m === 0.5) return "×½";
    if (m === 1) return "×1";
    if (m === 2) return "×2";
    if (m === 4) return "×4";
    return `×${m}`;
  }

  function formatShortMultiplier(m) {
    if (m === 0) return "0";
    if (m === 0.25) return "¼";
    if (m === 0.5) return "½";
    if (m === 1) return "·";
    if (m === 2) return "2";
    if (m === 4) return "4";
    return String(m);
  }

  function getMultiplierLabelEs(m) {
    if (m === 0) return "Inmune (sin efecto)";
    if (m === 0.25) return "Resiste mucho (×¼)";
    if (m === 0.5) return "Poco eficaz (×½)";
    if (m === 1) return "Daño neutro (×1)";
    if (m === 2) return "Súper eficaz (×2)";
    if (m === 4) return "Debilidad doble (×4)";
    return `×${m}`;
  }

  window.HG_TYPES = {
    TYPE_ORDER,
    TYPE_SHORT,
    CHART_GEN4,
    DEFENSIVE_ABILITY_NOTES,
    getMultiplier,
    getDualMultiplier,
    computeDefense,
    computeOffense,
    analyzeTeamDefense,
    formatMultiplier,
    formatShortMultiplier,
    getMultiplierLabelEs,
  };
})();
