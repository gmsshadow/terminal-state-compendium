import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));
const load = name => fs.readdirSync(path.join(ROOT, "packs/_source", name)).filter(f => f.endsWith(".json"))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, "packs/_source", name, f), "utf8")));
const PACKS = Object.fromEntries(manifest.packs.map(p => [p.name, load(p.name)]));
const COLL = { Item: "items", Actor: "actors", RollTable: "tables", JournalEntry: "journal" };

/** Fields of the terminal-state system's data models (module/data/*.mjs). */
const ITEM_FIELDS = {
  talent: ["description", "kind", "boost", "concept"],
  augment: ["description", "kind", "spec", "location", "effects", "load", "shutdown"],
  weapon: ["description", "category", "type", "skill", "damage", "critThreshold", "accuracy", "accuracyMax", "ammo", "reloads", "projectile",
    "range", "size", "grip", "spec", "upgrades", "features", "equipped"],
  armor: ["description", "rating", "ratingMax", "spec", "shield", "upgrades", "weight", "equipped"],
  gear: ["description", "effects", "spec", "weight", "quantity", "accuracy", "accuracyMax", "skill", "equipped"],
  app: ["description", "bpl", "type", "range", "rt", "lt", "skill"],
  injury: ["description", "kind", "location", "lethal", "timeLimit", "effect", "healing", "permanent"]
};
const SKILLS = ["endure", "force", "melee", "agility", "shoot", "stealth", "datamine", "fix", "heal", "observe", "persuade", "street", "drive"];
const SPECS = ["street", "consumer", "military", "rare"];
const DIES = [0, 6, 8, 10, 12];

test("manifest targets the terminal-state system and every pack has source", () => {
  assert.equal(manifest.relationships.systems[0].id, "terminal-state");
  for (const p of manifest.packs) assert.ok(PACKS[p.name].length > 0, p.name);
  const folderPacks = manifest.packFolders.flatMap(f => f.packs).sort();
  assert.deepEqual(folderPacks, manifest.packs.map(p => p.name).sort());
});

test("ids are valid, unique and keyed for their collection", () => {
  const all = new Set();
  for (const p of manifest.packs) {
    for (const d of PACKS[p.name]) {
      assert.match(d._id, /^[a-zA-Z0-9]{16}$/);
      assert.ok(!all.has(d._id), `duplicate id ${d._id}`);
      all.add(d._id);
      const coll = d._key.startsWith("!folders!") ? "folders" : COLL[p.type];
      assert.equal(d._key, `!${coll}!${d._id}`, d.name);
    }
  }
});

test("items match the system data models", () => {
  for (const p of manifest.packs.filter(p => p.type === "Item")) {
    for (const d of PACKS[p.name].filter(d => !d._key.startsWith("!folders!"))) {
      const fields = ITEM_FIELDS[d.type];
      assert.ok(fields, `${d.name}: unknown item type ${d.type}`);
      assert.deepEqual(Object.keys(d.system).sort(), [...fields].sort(), d.name);
      const s = d.system;
      if ("spec" in s) assert.ok(SPECS.includes(s.spec), `${d.name} spec`);
      if ("skill" in s && s.skill) assert.ok(SKILLS.includes(s.skill), `${d.name} skill ${s.skill}`);
      for (const k of ["accuracy", "accuracyMax", "ammo", "rating", "ratingMax"]) if (k in s) assert.ok(DIES.includes(s[k]), `${d.name} ${k}=${s[k]}`);
      if ("location" in s) assert.ok(["", "leg", "arm", "torso", "head"].includes(s.location), `${d.name} location`);
    }
  }
});

test("crit tables exist with the names the system draws from and cover every roll", () => {
  const tables = PACKS["ts-tables"].filter(d => d._key.startsWith("!tables!"));
  const injuries = new Set(PACKS["ts-injuries"].map(d => d._id));
  for (const loc of ["Leg", "Arm", "Torso", "Head"]) {
    const t = tables.find(t => t.name === `Crit: ${loc}`);
    assert.ok(t, `Crit: ${loc}`);
    assert.equal(t.formula, "1d10");
    for (const type of ["Piercing", "Slashing", "Blunt"]) {
      for (let roll = 1; roll <= 12; roll++) {
        const hits = t.results.filter(r => r.name.startsWith(type) && roll >= r.range[0] && roll <= r.range[1]);
        assert.equal(hits.length, 1, `${t.name} ${type} roll ${roll}`);
      }
    }
    for (const r of t.results) {
      assert.equal(r._key, `!tables.results!${t._id}.${r._id}`);
      assert.ok(injuries.has(r.documentUuid.split(".").pop()), `${r.name} links to an injury`);
    }
  }
  const mental = tables.find(t => t.name === "Crit: Mental");
  for (let roll = 1; roll <= 12; roll++) assert.equal(mental.results.filter(r => roll >= r.range[0] && roll <= r.range[1]).length, 1);
});

test("actors match the system data models", () => {
  for (const d of PACKS["ts-npcs"].filter(d => d._key.startsWith("!actors!"))) {
    assert.equal(d.type, "npc");
    assert.deepEqual(Object.keys(d.system.skills).sort(), [...SKILLS].sort(), d.name);
    for (const a of Object.values(d.system.attributes)) assert.ok(DIES.includes(a.max), d.name);
    for (const it of d.items) assert.equal(it._key, `!actors.items!${d._id}.${it._id}`);
  }
  for (const d of PACKS["ts-vehicles"].filter(d => d._key.startsWith("!actors!"))) {
    assert.equal(d.type, "vehicle");
    assert.ok(["drone", "vehicle"].includes(d.system.kind));
    assert.ok(DIES.includes(d.system.maneuverability) && DIES.includes(d.system.armor), d.name);
  }
});
