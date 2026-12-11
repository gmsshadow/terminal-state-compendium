import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, manifest.flags["terminal-state"].chargen), "utf8"));
const load = name => fs.readdirSync(path.join(ROOT, "packs/_source", name)).filter(f => f.endsWith(".json"))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, "packs/_source", name, f), "utf8")));
const folders = {};
const items = [], vehicles = [];
for (const p of manifest.packs) {
  const docs = load(p.name);
  for (const d of docs) if (d._key?.startsWith("!folders!")) folders[d._id] = d.name;
  for (const d of docs) {
    if (p.type === "Item" && d.system) items.push({ name: d.name, type: d.type, system: d.system, folder: folders[d.folder] ?? "", description: d.system.description });
    if (p.type === "Actor" && d.type === "vehicle") vehicles.push({ name: d.name, type: "vehicle", system: d.system });
  }
}

/* The same matching rules as the system's creator (module/apps/character-creator.mjs). */
const norm = s => String(s ?? "").toLowerCase().replace(/[™®]/g, "").replace(/\s+/g, " ").trim();
const asList = v => (v === undefined || v === null ? null : Array.isArray(v) ? v : [v]);
function matches(entry, f, ctx) {
  if (f.type && entry.type !== f.type) return false;
  const s = entry.system ?? {};
  const t = (want, have) => { const l = asList(want); return !l || l.map(norm).includes(norm(have)); };
  if (!t(f.size, s.size) || !t(f.category, s.category) || !t(f.spec, s.spec) || !t(f.kind, s.kind)) return false;
  if (f.folder && norm(entry.folder) !== norm(f.folder)) return false;
  if (f.bpl && !f.bpl.includes(Number(s.bpl))) return false;
  if (f.appType && !asList(f.appType).map(x => norm(x === "@profession" ? ctx.appType : x)).includes(norm(s.type))) return false;
  if (f.nameIncludes && !asList(f.nameIncludes).some(n => norm(entry.name).includes(norm(n)))) return false;
  if (f.name && !asList(f.name).map(norm).includes(norm(entry.name))) return false;
  return true;
}
const byName = (name, type) => items.find(e => norm(e.name) === norm(name) && (!type || e.type === type));

const CONCEPTS = ["active", "errant", "factor", "ghost", "hacker", "idol", "patch", "savant", "tank"];
const SKILLS = ["endure", "force", "melee", "agility", "shoot", "stealth", "datamine", "fix", "heal", "observe", "persuade", "street", "drive"];

function checkGrant(g, ctx, where) {
  if (g.note) return assert.ok(g.note.length, where);
  if (g.item) return assert.ok(byName(g.item), `${where}: no item "${g.item}"`);
  if (g.all) return assert.ok(items.some(e => matches(e, g.all, ctx)), `${where}: "all" matches nothing`);
  if (g.pick) {
    const n = items.filter(e => matches(e, g.pick, ctx)).length;
    return assert.ok(n >= (g.count ?? 1), `${where}: pick has ${n} matches`);
  }
  if (g.vehicle) {
    const n = vehicles.filter(e => matches(e, { kind: g.vehicle.kind, size: g.vehicle.size, name: g.vehicle.name }, ctx)).length;
    return assert.ok(n >= 1, `${where}: vehicle matches nothing`);
  }
  assert.fail(`${where}: unknown grant ${JSON.stringify(g)}`);
}

test("the manifest points the system at the creation data", () => {
  assert.equal(manifest.flags["terminal-state"].chargen, "chargen.json");
  assert.equal(data.version, 1);
});

test("roll tables cover every result", () => {
  const covers = (rows, values) => {
    for (const v of values) assert.ok(rows.some(r => { const [a, b = a] = r.roll.split("-").map(Number); return v >= a && v <= b; }), `roll ${v}`);
  };
  const d66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) d66.push(a * 10 + b);
  covers(data.origins, d66);
  covers(data.crewThemes, Array.from({ length: 12 }, (_, i) => i + 1));
  covers(data.neoConversions, [1, 2, 3, 4, 5, 6]);
  for (const col of ["fabricant", "human", "neo", "ringer", "general"]) {
    for (let n = 2; n <= 20; n++) assert.ok(data.names[col][String(n)], `${col} name ${n}`);
  }
  for (const k of ["hair", "face", "clothes", "affectation"]) assert.equal(data.appearance[k].length, 10, k);
  assert.equal(data.fabricantAppearance.length, 12);
  for (const r of data.origins) for (const o of r.options) assert.ok(o.name && o.authority, r.roll);
});

test("every concept has three professions whose talents and augments exist", () => {
  assert.deepEqual(Object.keys(data.concepts).sort(), CONCEPTS);
  for (const [k, c] of Object.entries(data.concepts)) {
    const talent = byName(c.talent, "talent");
    assert.ok(talent && talent.system.kind === "concept" && talent.system.concept === k, `${k} concept talent`);
    assert.equal(c.abilities.length, 3, `${k} abilities`);
    for (const a of c.abilities) assert.ok(talent.description.replace(/&#x27;/g, "'").includes(`<strong>${a}:</strong>`), `${k} ability ${a}`);
    assert.equal(c.professions.length, 3, k);
    for (const p of c.professions) {
      assert.ok(byName(p.talent, "talent")?.system.kind === "professional", `${k}/${p.name} talent ${p.talent}`);
      assert.ok(SKILLS.includes(p.required), `${p.name} required skill`);
      assert.ok(p.skills.includes(p.required), `${p.name} required skill is listed`);
      for (const s of p.skills) assert.ok(SKILLS.includes(s), `${p.name} skill ${s}`);
      for (const a of p.augments) assert.ok(byName(a, "augment"), `${p.name} augment ${a}`);
    }
    for (const key of ["pride", "problem", "purpose"]) assert.equal(c[key].length, 3, `${k} ${key}`);
    assert.equal(c.relationships.length, 4, `${k} relationships`);
  }
});

test("every starting gear option resolves against the packs", () => {
  for (const [k, c] of Object.entries(data.concepts)) {
    assert.ok(c.gear.length >= 5, `${k} gear rows`);
    for (const p of c.professions) {
      const ctx = { appType: p.appType ?? "" };
      c.gear.forEach((row, r) => row.forEach(o => o.grants.forEach((g, gi) => checkGrant(g, ctx, `${k}/${p.name} row ${r + 1} "${o.label}" #${gi}`))));
    }
  }
  for (const t of data.crewThemes) for (const g of t.grants) checkGrant(g, {}, `crew ${t.name}`);
  for (const t of data.crewThemes) if (t.skill) assert.ok(SKILLS.includes(t.skill), t.name);
});

test("augments the creator needs by name exist", () => {
  for (const name of ["Datalink (Consumer)", "Empathy Switch", "Backup Organs", "Beautification", "Quickened Reflexes"]) {
    assert.ok(byName(name, "augment"), name);
  }
  assert.ok(items.some(e => matches(e, { type: "augment", kind: "cybernetic", spec: "military" }, {})));
  assert.ok(items.filter(e => matches(e, { type: "augment", kind: "cybernetic", spec: "consumer" }, {})).length >= 2);
  assert.ok(items.some(e => matches(e, { type: "augment", kind: "biomorphic" }, {})));
});

test("lifestyle table", () => {
  const t = data.lifestyle;
  assert.deepEqual(t.lifestyle.map(o => o.rep), [0, 1, 2, 4, 6]);
  assert.equal(t.dressCode.length, 4);
  assert.equal(t.accommodations.length, 6);
});
