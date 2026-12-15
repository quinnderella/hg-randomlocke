const assert = require("assert");
const fs = require("fs");
const path = require("path");

global.window = global;
require(path.join(__dirname, "..", "js", "gamedata.js"));
require(path.join(__dirname, "..", "js", "sav-parser.js"));
require(path.join(__dirname, "..", "js", "showdown.js"));

function writeU16(buf, ofs, val) {
  buf[ofs] = val & 0xff;
  buf[ofs + 1] = (val >>> 8) & 0xff;
}

function writeU32(buf, ofs, val) {
  buf[ofs] = val & 0xff;
  buf[ofs + 1] = (val >>> 8) & 0xff;
  buf[ofs + 2] = (val >>> 16) & 0xff;
  buf[ofs + 3] = (val >>> 24) & 0xff;
}

function encodeGen4Ascii(str) {
  const table = window.HG_DATA.gen4Chars;
  const out = [];
  for (const ch of str) {
    const idx = table.indexOf(ch);
    assert(idx > 0, `Char not found in Gen4 table: ${ch}`);
    out.push(idx);
  }
  out.push(0xffff);
  return out;
}

function makePlainPk4({ pid, species, item, ability, moves, level, exp, nick, locId, isParty }) {
  const buf = new Uint8Array(isParty ? 236 : 136);
  writeU32(buf, 0x00, pid);
  writeU16(buf, 0x04, 0);
  writeU16(buf, 0x08, species);
  writeU16(buf, 0x0a, item);
  writeU16(buf, 0x0c, 12345);
  writeU16(buf, 0x0e, 54321);
  writeU32(buf, 0x10, exp);
  buf[0x15] = ability;
  writeU16(buf, 0x28, moves[0] || 0);
  writeU16(buf, 0x2a, moves[1] || 0);
  writeU16(buf, 0x2c, moves[2] || 0);
  writeU16(buf, 0x2e, moves[3] || 0);
  // IVs all 31
  writeU32(buf, 0x38, 0x3fffffff);
  writeU16(buf, 0x46, locId);
  const chars = encodeGen4Ascii(nick);
  chars.forEach((code, i) => writeU16(buf, 0x48 + i * 2, code));
  if (isParty) {
    buf[0x8c] = level;
  }
  return window.HG_SAV.encryptPk4ForTest(buf);
}

// Create 512 KB HGSS save buffer with secondary partition active (counter 5 > 2)
const sav = new Uint8Array(0x80000 + 122); // Simulate DeSmuME .dsv!
// Primary magic & counter = 2
writeU32(sav, 0xf628 - 0x14, 2);
writeU32(sav, 0xf628 - 0x08, 0x20060623);
writeU32(sav, 0xf700 + 0x12310 - 0x14, 2);
writeU32(sav, 0xf700 + 0x12310 - 0x08, 0x20060623);

// Secondary partition (+0x40000) active with counter = 5
const gBase = 0x40000;
const sBase = 0x40000 + 0xf700;
writeU32(sav, gBase + 0xf628 - 0x14, 5);
writeU32(sav, gBase + 0xf628 - 0x08, 0x20060623);
writeU32(sav, sBase + 0x12310 - 0x14, 5);
writeU32(sav, sBase + 0x12310 - 0x08, 0x20060623);

// Trainer name "Charlie", 3 Johto badges (0b00000111)
encodeGen4Ascii("Charlie").forEach((c, i) => writeU16(sav, gBase + 0x64 + i * 2, c));
sav[gBase + 0x64 + 0x1a] = 0b00000111;

// 1 Party Pokemon: Garchomp (#445) nick "Chompy" Lv 24
sav[gBase + 0x94] = 1;
const p1 = makePlainPk4({
  pid: 0x12345678,
  species: 445,
  item: 234, // Leftovers
  ability: 62, // Guts (randomized!)
  moves: [89, 337, 157, 14], // Earthquake, Dragon Claw, Rock Slide, Swords Dance
  level: 24,
  exp: 17000,
  nick: "Chompy",
  locId: 177, // Ruta 29
  isParty: true,
});
sav.set(p1, gBase + 0x98);

// Box 1 ("CAJA 1") Pokemon: Ampharos (#181)
encodeGen4Ascii("CAJA 1").forEach((c, i) => writeU16(sav, sBase + 0x12008 + i * 2, c));
const b1 = makePlainPk4({
  pid: 0xabcdef03,
  species: 181,
  item: 0,
  ability: 9,
  moves: [85],
  level: 20,
  exp: 6859, // Medium Slow Lv 21-ish
  nick: "Faro",
  locId: 180,
  isParty: false,
});
sav.set(b1, sBase + 0);

// Box 18 ("MUERTOS") Pokemon: Togepi (#175)
encodeGen4Ascii("MUERTOS").forEach((c, i) => writeU16(sav, sBase + 0x12008 + 17 * 40 + i * 2, c));
const deadMon = makePlainPk4({
  pid: 0x77771111,
  species: 175,
  item: 0,
  ability: 32,
  moves: [118],
  level: 12,
  exp: 1382,
  nick: "Huevito",
  locId: 126,
  isParty: false,
});
sav.set(deadMon, sBase + 17 * 0x1000);

const parsed = window.HG_SAV.parseSaveFile(sav.buffer);
assert.strictEqual(parsed.trainerName, "Charlie");
assert.deepStrictEqual(parsed.badges, ["johto_1", "johto_2", "johto_3"]);
assert.strictEqual(parsed.party.length, 1);
assert.strictEqual(parsed.party[0].speciesId, 445);
assert.strictEqual(parsed.party[0].nickname, "Chompy");
assert.strictEqual(parsed.party[0].level, 24);
assert.strictEqual(parsed.box.length, 1);
assert.strictEqual(parsed.box[0].nickname, "Faro");
assert.strictEqual(parsed.dead.length, 1);
assert.strictEqual(parsed.dead[0].nickname, "Huevito");
assert.strictEqual(parsed.dead[0].status, "dead");

const sdText = window.HG_SHOWDOWN.exportTeam(parsed.party);
assert(sdText.includes("Chompy (Garchomp)"), `Unexpected Showdown text:\n${sdText}`);
assert(sdText.includes("- Earthquake"));
const reimported = window.HG_SHOWDOWN.parseTeam(sdText);
assert.strictEqual(reimported.length, 1);
assert.strictEqual(reimported[0].speciesId, 445);
assert.strictEqual(reimported[0].nickname, "Chompy");

console.log("ALL ENGINE TESTS PASSED!");
console.log("Sample Showdown output:\n" + sdText);
