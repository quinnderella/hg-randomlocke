/**
 * Generation IV (HeartGold / SoulSilver) .sav and .dsv client-side binary parser.
 * Supports raw 512 KB .sav files and DeSmuME .dsv files without external dependencies.
 */
(function () {
  "use strict";

  const PARTITION_SIZE = 0x40000;
  const GENERAL_SIZE = 0xF628;
  const GENERAL_GAP = 0xD8;
  const STORAGE_START = GENERAL_SIZE + GENERAL_GAP; // 0xF700
  const STORAGE_SIZE = 0x12310;

  const SIZE_STORED = 136;
  const SIZE_PARTY = 236;
  const PARTY_COUNT_OFS = 0x94;
  const PARTY_OFS = 0x98;
  const TRAINER_OFS = 0x64;

  const BOX_COUNT = 18;
  const BOX_SLOTS = 30;
  const BOX_STRIDE = 0x1000;
  const BOX_NAMES_OFS = 0x12008;
  const BOX_NAME_LEN = 40;

  const MAGIC_INTL = 0x20060623;
  const MAGIC_KOR = 0x20070903;

  const BLOCK_POSITION = [
    0, 1, 2, 3,  0, 1, 3, 2,  0, 2, 1, 3,  0, 3, 1, 2,
    0, 2, 3, 1,  0, 3, 2, 1,  1, 0, 2, 3,  1, 0, 3, 2,
    2, 0, 1, 3,  3, 0, 1, 2,  2, 0, 3, 1,  3, 0, 2, 1,
    1, 2, 0, 3,  1, 3, 0, 2,  2, 1, 0, 3,  3, 1, 0, 2,
    2, 3, 0, 1,  3, 2, 0, 1,  1, 2, 3, 0,  1, 3, 2, 0,
    2, 1, 3, 0,  3, 1, 2, 0,  2, 3, 1, 0,  3, 2, 1, 0,
    0, 1, 2, 3,  0, 1, 3, 2,  0, 2, 1, 3,  0, 3, 1, 2,
    0, 2, 3, 1,  0, 3, 2, 1,  1, 0, 2, 3,  1, 0, 3, 2,
  ];

  const BLOCK_POSITION_INVERT = [
    0, 1, 2, 4, 3, 5, 6, 7,
    12, 18, 13, 19, 8, 10, 14, 20,
    16, 22, 9, 11, 15, 21, 17, 23,
    0, 1, 2, 4, 3, 5, 6, 7,
  ];

  const DEAD_BOX_REGEX = /\b(muert|dead|rip|cement|caid|faint|grave|bajas|fallen)\w*/i;

  function readU16(bytes, ofs) {
    return (bytes[ofs] | (bytes[ofs + 1] << 8)) >>> 0;
  }

  function readU32(bytes, ofs) {
    return (
      bytes[ofs] |
      (bytes[ofs + 1] << 8) |
      (bytes[ofs + 2] << 16) |
      (bytes[ofs + 3] * 0x1000000)
    ) >>> 0;
  }

  function compareCounters(c1, c2) {
    if (c1 === 0xFFFFFFFF && c2 !== 0xFFFFFFFE) return 1;
    if (c2 === 0xFFFFFFFF && c1 !== 0xFFFFFFFE) return 0;
    if (c1 > c2) return 0;
    if (c1 < c2) return 1;
    return 2;
  }

  function getActivePartition(bytes, begin, length) {
    if (bytes.length < PARTITION_SIZE + begin + length) {
      return 0;
    }
    const ofs1 = begin + length - 0x14;
    const ofs2 = ofs1 + PARTITION_SIZE;

    const magic1 = readU32(bytes, begin + length - 8);
    const magic2 = readU32(bytes, PARTITION_SIZE + begin + length - 8);
    const valid1 = magic1 === MAGIC_INTL || magic1 === MAGIC_KOR;
    const valid2 = magic2 === MAGIC_INTL || magic2 === MAGIC_KOR;
    if (valid1 && !valid2) return 0;
    if (!valid1 && valid2) return 1;

    const rMajor = compareCounters(readU32(bytes, ofs1), readU32(bytes, ofs2));
    if (rMajor !== 2) return rMajor;

    const rMinor = compareCounters(readU32(bytes, ofs1 + 4), readU32(bytes, ofs2 + 4));
    return rMinor === 1 ? 1 : 0;
  }

  function cryptArray(buf, start, end, seed) {
    let s = seed >>> 0;
    for (let ofs = start; ofs < end; ofs += 2) {
      s = (Math.imul(0x41C64E6D, s) + 0x00006073) >>> 0;
      const xor = (s >>> 16) & 0xFFFF;
      buf[ofs] ^= xor & 0xFF;
      buf[ofs + 1] ^= (xor >>> 8) & 0xFF;
    }
  }

  function calcPk4Checksum(buf) {
    let sum = 0;
    for (let ofs = 8; ofs < SIZE_STORED; ofs += 2) {
      sum = (sum + readU16(buf, ofs)) & 0xFFFF;
    }
    return sum;
  }

  function unshuffleBlocks(buf, sv) {
    const copy = buf.slice(8, SIZE_STORED);
    const base = sv * 4;
    for (let i = 0; i < 4; i++) {
      const srcBlock = BLOCK_POSITION[base + i];
      const srcStart = srcBlock * 32;
      const dstStart = 8 + i * 32;
      for (let b = 0; b < 32; b++) {
        buf[dstStart + b] = copy[srcStart + b];
      }
    }
  }

  function decryptPk4(rawBytes) {
    const buf = new Uint8Array(rawBytes);
    const pv = readU32(buf, 0);
    const sanity = readU16(buf, 4);
    const chk = readU16(buf, 6);

    if (pv === 0 && chk === 0) return null;

    // Always try decrypting first so a 1-in-65536 ciphertext checksum collision
    // is never mistaken for unencrypted data.
    const dec = new Uint8Array(buf);
    const sv = (pv >>> 13) & 31;
    cryptArray(dec, 8, SIZE_STORED, chk);
    if (dec.length >= SIZE_PARTY) {
      cryptArray(dec, SIZE_STORED, SIZE_PARTY, pv);
    }
    unshuffleBlocks(dec, sv);

    if (calcPk4Checksum(dec) === chk) {
      return dec;
    }
    if (sanity === 0 && calcPk4Checksum(buf) === chk) {
      return buf;
    }
    return null;
  }

  function encryptPk4ForTest(plainBytes) {
    const buf = new Uint8Array(plainBytes);
    const pv = readU32(buf, 0);
    const chk = calcPk4Checksum(buf);
    buf[6] = chk & 0xFF;
    buf[7] = (chk >>> 8) & 0xFF;
    const sv = BLOCK_POSITION_INVERT[(pv >>> 13) & 31];
    unshuffleBlocks(buf, sv);
    cryptArray(buf, 8, SIZE_STORED, chk);
    if (buf.length >= SIZE_PARTY) {
      cryptArray(buf, SIZE_STORED, SIZE_PARTY, pv);
    }
    return buf;
  }

  function decodeGen4String(bytes, start, byteLen) {
    const table = (window.HG_DATA && window.HG_DATA.gen4Chars) || [];
    let out = "";
    for (let ofs = start; ofs + 1 < start + byteLen; ofs += 2) {
      const code = readU16(bytes, ofs);
      if (code === 0xFFFF || code === 0x0000) break;
      if (code === 0x246D) {
        out += "♂";
      } else if (code === 0x246E) {
        out += "♀";
      } else if (code < table.length && table[code]) {
        out += table[code];
      }
    }
    return out.trim();
  }

  function expAtLevel(growth, n) {
    if (n <= 1) return 0;
    const n3 = n * n * n;
    switch (growth) {
      case 0: // Medium Fast
        return n3;
      case 1: // Erratic
        if (n <= 50) return Math.floor((n3 * (100 - n)) / 50);
        if (n <= 68) return Math.floor((n3 * (150 - n)) / 100);
        if (n <= 98) return Math.floor((n3 * Math.floor((1911 - 10 * n) / 3)) / 500);
        return Math.floor((n3 * (160 - n)) / 100);
      case 2: // Fluctuating
        if (n <= 15) return Math.floor((n3 * (Math.floor((n + 1) / 3) + 24)) / 50);
        if (n <= 36) return Math.floor((n3 * (n + 14)) / 50);
        return Math.floor((n3 * (Math.floor(n / 2) + 32)) / 50);
      case 3: // Medium Slow
        return Math.max(0, Math.floor((6 * n3) / 5) - 15 * n * n + 100 * n - 140);
      case 4: // Fast
        return Math.floor((4 * n3) / 5);
      case 5: // Slow
        return Math.floor((5 * n3) / 4);
      default:
        return n3;
    }
  }

  function calcLevelFromExp(growth, exp) {
    for (let lv = 100; lv >= 2; lv--) {
      if (exp >= expAtLevel(growth, lv)) return lv;
    }
    return 1;
  }

  function parsePk4Entity(rawBytes, isParty, slotInfo) {
    const dec = decryptPk4(rawBytes);
    if (!dec) return null;

    const species = readU16(dec, 0x08);
    if (species < 1 || species > 493) return null;

    const iv32 = readU32(dec, 0x38);
    const isEgg = ((iv32 >>> 30) & 1) === 1;
    const data = window.HG_DATA;
    if (isEgg) {
      const pid = readU32(dec, 0x00);
      const eggCycles = dec[0x14];
      const metLocExt = readU16(dec, 0x46);
      const metLocDp = readU16(dec, 0x80);
      const metLocId = metLocExt || metLocDp;
      const routeName = (data && data.locationsEs && data.locationsEs[String(metLocId)]) || "";
      return {
        uid: `pk4_${pid.toString(16).padStart(8, "0")}_egg_${slotInfo.tag}`,
        pid,
        speciesId: 0,
        isEgg: true,
        eggCycles,
        eggSteps: eggCycles * 255,
        nickname: "Huevo",
        level: 0,
        shiny: false,
        gender: "N",
        natureId: null,
        abilityId: 0,
        itemId: 0,
        moves: [],
        metLocId,
        route: routeName,
        status: slotInfo.status,
      };
    }

    const pMeta = data && data.pokemon[species];

    const pid = readU32(dec, 0x00);
    const heldItem = readU16(dec, 0x0A);
    const tid = readU16(dec, 0x0C);
    const sid = readU16(dec, 0x0E);
    const exp = readU32(dec, 0x10);
    const abilityId = dec[0x15];
    const natureId = pid % 25;

    const evs = {
      hp: dec[0x18],
      atk: dec[0x19],
      def: dec[0x1A],
      spe: dec[0x1B],
      spa: dec[0x1C],
      spd: dec[0x1D],
    };

    const moves = [
      readU16(dec, 0x28),
      readU16(dec, 0x2A),
      readU16(dec, 0x2C),
      readU16(dec, 0x2E),
    ].filter((m) => m > 0 && m < (data ? data.movesEn.length : 468));

    const ivs = {
      hp: iv32 & 0x1F,
      atk: (iv32 >>> 5) & 0x1F,
      def: (iv32 >>> 10) & 0x1F,
      spe: (iv32 >>> 15) & 0x1F,
      spa: (iv32 >>> 20) & 0x1F,
      spd: (iv32 >>> 25) & 0x1F,
    };

    const genderFlag = (dec[0x40] >>> 1) & 0x3;
    const gender = genderFlag === 0 ? "M" : genderFlag === 1 ? "F" : "N";

    const rawNick = decodeGen4String(dec, 0x48, 22);
    const defaultSpeciesUpper = pMeta ? pMeta.name.toUpperCase() : "";
    const defaultSpeciesEsUpper = pMeta ? pMeta.nameEs.toUpperCase() : "";
    const nickname =
      rawNick &&
      rawNick.toUpperCase() !== defaultSpeciesUpper &&
      rawNick.toUpperCase() !== defaultSpeciesEsUpper
        ? rawNick
        : pMeta
        ? pMeta.name
        : `Pokemon #${species}`;

    const metLocExt = readU16(dec, 0x46);
    const metLocDp = readU16(dec, 0x80);
    const locId = metLocExt || metLocDp;
    const routeName =
      (data && data.locationsEs && data.locationsEs[String(locId)]) ||
      (locId ? `Zona #${locId}` : "Desconocida");

    const level =
      isParty && dec.length >= SIZE_PARTY && dec[0x8C] > 0
        ? dec[0x8C]
        : calcLevelFromExp(pMeta ? pMeta.growth : 0, exp);

    const shinyXor = (tid ^ sid ^ ((pid >>> 16) ^ (pid & 0xFFFF))) >>> 0;
    const isShiny = shinyXor < 8;

    return {
      uid: `pk4_${pid.toString(16)}_${species}_${slotInfo.tag}`,
      pid,
      speciesId: species,
      nickname,
      level,
      shiny: isShiny,
      gender,
      natureId,
      abilityId,
      itemId: heldItem,
      moves,
      ivs,
      evs,
      metLocId: locId,
      route: routeName,
      status: slotInfo.status,
      boxName: slotInfo.boxName || "",
      causeOfDeath: slotInfo.status === "dead" ? `Detectado en caja "${slotInfo.boxName}"` : "",
    };
  }

  function parseSaveFile(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length < STORAGE_START + STORAGE_SIZE) {
      throw new Error("El archivo es demasiado pequeño para ser una partida válida de HeartGold/SoulSilver.");
    }

    const genPart = getActivePartition(bytes, 0, GENERAL_SIZE);
    const stoPart = getActivePartition(bytes, STORAGE_START, STORAGE_SIZE);

    const genBase = genPart * PARTITION_SIZE;
    const stoBase = stoPart * PARTITION_SIZE + STORAGE_START;

    const magicGen = readU32(bytes, genBase + GENERAL_SIZE - 8);
    if (magicGen !== MAGIC_INTL && magicGen !== MAGIC_KOR) {
      throw new Error(
        "No se detectó la firma de HeartGold/SoulSilver. Asegúrate de subir el archivo .sav o .dsv de Pokémon HeartGold/SoulSilver (no un save state .dst/.ml1)."
      );
    }

    const general = bytes.subarray(genBase, genBase + GENERAL_SIZE);
    const storage = bytes.subarray(stoBase, stoBase + STORAGE_SIZE);

    const trainerName = decodeGen4String(general, TRAINER_OFS, 16) || "Entrenador";
    const tid = readU16(general, TRAINER_OFS + 0x10);
    const gender = general[TRAINER_OFS + 0x18];
    const johtoBadgesMask = general[TRAINER_OFS + 0x1A];
    const gameClear = (general[TRAINER_OFS + 0x1D] & 1) === 1;
    const kantoBadgesMask = general[TRAINER_OFS + 0x1F];
    const hours = readU16(general, TRAINER_OFS + 0x22);
    const minutes = general[TRAINER_OFS + 0x24];

    const badges = [];
    for (let i = 0; i < 8; i++) {
      if ((johtoBadgesMask & (1 << i)) !== 0) badges.push(`johto_${i + 1}`);
    }
    if (gameClear) badges.push("johto_league");
    for (let i = 0; i < 8; i++) {
      if ((kantoBadgesMask & (1 << i)) !== 0) badges.push(`kanto_${i + 1}`);
    }

    const partyCount = Math.min(6, general[PARTY_COUNT_OFS] || 0);
    const party = [];
    for (let slot = 0; slot < partyCount; slot++) {
      const start = PARTY_OFS + slot * SIZE_PARTY;
      const mon = parsePk4Entity(general.subarray(start, start + SIZE_PARTY), true, {
        status: "team",
        tag: `party${slot}`,
      });
      if (mon) party.push(mon);
    }

    const boxNames = [];
    for (let b = 0; b < BOX_COUNT; b++) {
      const bName = decodeGen4String(storage, BOX_NAMES_OFS + b * BOX_NAME_LEN, BOX_NAME_LEN);
      boxNames.push(bName || `Caja ${b + 1}`);
    }

    const boxPokemon = [];
    const deadBoxPokemon = [];
    for (let b = 0; b < BOX_COUNT; b++) {
      const boxName = boxNames[b];
      const isDeadBox = DEAD_BOX_REGEX.test(boxName);
      const boxBase = b * BOX_STRIDE;
      for (let s = 0; s < BOX_SLOTS; s++) {
        const start = boxBase + s * SIZE_STORED;
        const mon = parsePk4Entity(storage.subarray(start, start + SIZE_STORED), false, {
          status: isDeadBox ? "dead" : "box",
          boxName,
          tag: `b${b}s${s}`,
        });
        if (mon) {
          if (isDeadBox) deadBoxPokemon.push(mon);
          else boxPokemon.push(mon);
        }
      }
    }

    return {
      trainerName,
      tid,
      gender,
      playTime: `${hours}h ${String(minutes).padStart(2, "0")}m`,
      badges,
      party,
      box: boxPokemon,
      dead: deadBoxPokemon,
      boxNames,
    };
  }

  window.HG_SAV = {
    parseSaveFile,
    encryptPk4ForTest,
    calcLevelFromExp,
  };
})();
