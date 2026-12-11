/**
 * Compile the compendium packs.
 *   npm run build     packs/_source/<pack>/*.json  ->  packs/<pack> (LevelDB, what Foundry loads)
 *   npm run extract   packs/<pack>  ->  packs/_source/<pack>/*.json (after editing the packs inside Foundry)
 * The JSON under packs/_source is the source of truth: edit it, then run `npm run build` and commit both.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "module.json"), "utf8"));
const extract = process.argv.includes("--extract");

for (const pack of manifest.packs) {
  const src = path.join(ROOT, "packs/_source", pack.name);
  const dest = path.join(ROOT, pack.path);
  if (extract) {
    await fs.rm(src, { recursive: true, force: true });
    await extractPack(dest, src, { clean: true, folders: false, log: false });
  } else {
    await fs.rm(dest, { recursive: true, force: true });
    await compilePack(src, dest, { recursive: false, log: false });
  }
  console.log(`${extract ? "extracted" : "compiled"} ${pack.name}`);
}
