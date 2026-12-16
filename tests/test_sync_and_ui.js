const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const rootDir = path.join(__dirname, "..");

// 1. Syntax check all JS scripts
const jsFiles = [
  "js/config.js",
  "js/gamedata.js",
  "js/evolutions-data.js",
  "js/map-data.js",
  "js/gyms-data.js",
  "js/types-data.js",
  "js/sav-parser.js",
  "js/showdown.js",
  "js/sync.js",
  "js/app.js",
];

for (const rel of jsFiles) {
  const full = path.join(rootDir, rel);
  const src = fs.readFileSync(full, "utf8");
  new vm.Script(src, { filename: rel });
}
console.log(`1. Syntax check OK across all ${jsFiles.length} JS bundles.`);

// 2. Verify DOM ID references in app.js match index.html (static or rendered)
const htmlSrc = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
const appSrc = fs.readFileSync(path.join(rootDir, "js/app.js"), "utf8");

const idMatches = [...appSrc.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]);
const uniqueIds = [...new Set(idMatches)];
for (const id of uniqueIds) {
  const inStaticHtml = htmlSrc.includes(`id="${id}"`);
  const inDynamicRender = appSrc.includes(`id="${id}"`);
  assert(
    inStaticHtml || inDynamicRender,
    `Missing DOM element id="${id}" in both index.html and dynamic templates!`
  );
}
console.log(`2. Verified all ${uniqueIds.length} DOM element IDs exist.`);

// 3. Test conflict-free multi-player merge in sync.js
global.window = {
  location: { search: "", href: "https://quinnderella.github.io/hg-randomlocke/", protocol: "https:" },
  addEventListener: () => {},
};
global.localStorage = {
  _store: {},
  getItem(k) { return this._store[k] || null; },
  setItem(k, v) { this._store[k] = String(v); },
};
global.document = { visibilityState: "visible" };

require(path.join(rootDir, "js/sync.js"));

const base = {
  resetEpoch: 1000,
  settingsUpdatedAt: 1000,
  settings: { maxLives: 15, kantoEnabled: false, activeMilestoneId: "johto_1" },
  players: {
    charlie: { id: "charlie", name: "Charlie", pokemon: [], updatedAt: 1000 },
    kaqui: { id: "kaqui", name: "Kaqui", pokemon: [], updatedAt: 1000 },
    berzek: { id: "berzek", name: "Berzek", pokemon: [], updatedAt: 1000 },
    koke: { id: "koke", name: "Koke", pokemon: [], updatedAt: 1000 },
  },
  matches: [],
  feed: [],
  deletedIds: [],
};

// Simulate Charlie adding a Pokemon locally while Kaqui adds a Pokemon + logs a PvP match remotely
const charlieLocal = JSON.parse(JSON.stringify(base));
charlieLocal.players.charlie.pokemon.push({ uid: "c1", speciesId: 445, nickname: "Chompy", status: "team" });
charlieLocal.players.charlie.updatedAt = 2000;
charlieLocal.feed.push({ id: "ev_c", ts: 2000, text: "Charlie caught Chompy" });

const kaquiRemote = JSON.parse(JSON.stringify(base));
kaquiRemote.players.kaqui.pokemon.push({ uid: "k1", speciesId: 94, nickname: "Sombra", status: "team" });
kaquiRemote.players.kaqui.updatedAt = 2100;
kaquiRemote.matches.push({ id: "m1", p1: "kaqui", p2: "berzek", score1: 2, score2: 0, winner: "kaqui", updatedAt: 2100 });
kaquiRemote.feed.push({ id: "ev_k", ts: 2100, text: "Kaqui beat Berzek" });

const merged = global.window.HG_SYNC.mergeStates(charlieLocal, kaquiRemote);
assert.strictEqual(merged.players.charlie.pokemon.length, 1, "Charlie edit preserved");
assert.strictEqual(merged.players.kaqui.pokemon.length, 1, "Kaqui edit preserved");
assert.strictEqual(merged.matches.length, 1, "PvP match preserved");
assert.strictEqual(merged.feed.length, 2, "Both feed events preserved");

// 3b. Regression test: brand-new device (phone) opening later with newer empty local timestamps MUST receive remote Pokemon
const freshPhone = {
  resetEpoch: 9999999,
  settingsUpdatedAt: 9999999,
  settings: { maxLives: 15 },
  players: {
    charlie: { id: "charlie", name: "Charlie", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 9999999 },
    kaqui: { id: "kaqui", name: "Kaqui", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 9999999 },
    berzek: { id: "berzek", name: "Berzek", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 9999999 },
    koke: { id: "koke", name: "Koke", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 9999999 },
  },
  matches: [],
  feed: [],
  deletedIds: [],
};
const phoneMerged = global.window.HG_SYNC.mergeStates(freshPhone, kaquiRemote);
assert.strictEqual(phoneMerged.players.kaqui.pokemon.length, 1, "Fresh phone must pull live Supabase Pokemon even with newer local clock");
console.log("3. Conflict-free 4-player + fresh-device state merge test PASSED.");

// 4. Test Gen 4 Type Chart accuracy (HGSS rules: 17 types, Steel resists Ghost/Dark)
require(path.join(rootDir, "js/types-data.js"));
const T = global.window.HG_TYPES;
assert.strictEqual(T.TYPE_ORDER.length, 17, "Gen 4 has exactly 17 types");
assert.strictEqual(T.getMultiplier("ghost", "steel"), 0.5, "Gen 4: Steel resists Ghost");
assert.strictEqual(T.getMultiplier("dark", "steel"), 0.5, "Gen 4: Steel resists Dark");

const scizor = T.computeDefense(["bug", "steel"]);
assert.deepStrictEqual(scizor.groups.x4, ["fire"], "Scizor 4x weak only to Fire");
assert.deepStrictEqual(scizor.groups.x2, [], "Scizor has no 2x weaknesses");
assert(scizor.groups.x0.includes("poison"), "Scizor immune to Poison");
assert(scizor.groups.x05.includes("ghost") && scizor.groups.x05.includes("dark"), "Scizor resists Ghost and Dark in Gen 4");

const spiritomb = T.computeDefense(["dark", "ghost"]);
assert.strictEqual(spiritomb.groups.x4.length + spiritomb.groups.x2.length, 0, "Spiritomb has 0 weaknesses in Gen 4");
assert.deepStrictEqual(spiritomb.groups.x0.sort(), ["fighting", "normal", "psychic"], "Spiritomb immunities");

const garchomp = T.computeDefense(["dragon", "ground"]);
assert.deepStrictEqual(garchomp.groups.x4, ["ice"], "Garchomp 4x weak to Ice");
assert.deepStrictEqual(garchomp.groups.x2, ["dragon"], "Garchomp 2x weak to Dragon");
assert.deepStrictEqual(garchomp.groups.x0, ["electric"], "Garchomp immune to Electric");

const boltBeam = T.computeOffense(["electric", "ice"]);
assert.strictEqual(boltBeam.superCount, 5, "BoltBeam hits 5 mono-types super effectively (water, flying, grass, ground, dragon)");
assert.strictEqual(boltBeam.neutralOrBetterCount, 17, "BoltBeam hits all 17 mono-types at least neutrally");
assert.strictEqual(boltBeam.groups.x0.length, 0, "Nothing is immune to both Electric and Ice");
console.log("4. Gen 4 Type Chart engine tests PASSED.");
