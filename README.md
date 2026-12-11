# Terminal State: Core Compendium

A Foundry VTT (V14) content module for the [Terminal State game system](https://github.com/gmsshadow/terminal-state-fvtt)
(`terminal-state`). It packages the rules content of the *Terminal State* (TRMNL.ST8) rulebook as ready-to-drag
compendium documents that match the system's data models exactly.

## Contents

| Pack | Type | What's in it |
| --- | --- | --- |
| Rules Reference | Journal | Read-me and setup guide, gear standards, weapon/projectile/armor/drone/vehicle upgrade tables, viral programs and system AI |
| Talents | Item | 9 concept talents (with their three abilities), 27 professional talents, 29 general talents |
| Augments | Item | 26 cybernetics, 15 biomorphics, 12 cosmetic augments, 4 Datalink specs |
| Weapons & Explosives | Item | Ranged, archaic ranged and melee weapons, the 8 example loadouts, bulk explosives and grenades |
| Armor & Shields | Item | 5 armors (incl. weapon harness), 3 shields |
| Gear & Goods | Item | Standard equipment, archaic items, starting kits, consumer goods, repair and medical equipment, drugs |
| Apps | Item | All 34 apps with type, BPL, range, runtime and load time |
| Critical Injuries | Item | Every leg/arm/torso/head injury, mental trauma and Fabricant failure, as `injury` items |
| Roll Tables | RollTable | `Crit: Leg`, `Crit: Arm`, `Crit: Torso`, `Crit: Head`, `Crit: Mental`, both Fabricant failure tables, Hacking Glitches, Vehicle Critical Damage |
| Drones & Vehicles | Actor | 13 drones and 12 vehicles |
| NPCs | Actor | 19 typical NPCs, 8 drones & automatons, 16 VIPs, 5 Grells |

Costs (which the system has no field for) are shown in each description and stored in
`flags["terminal-state-compendium"].cost`.

## Install

Install the **Terminal State** system first, then add this module with the manifest URL:

```
https://raw.githubusercontent.com/gmsshadow/terminal-state-compendium/refs/heads/main/module.json
```

Enable it in your world under **Manage Modules**.


## Character creator data

`chargen.json` holds the book's character creation tables for the system's guided creator (Create Character in the
Actors sidebar, system 0.2.0+): origins and corporate authorities, crew themes, name, age and appearance tables, Neo
conversions, lifestyle costs, and for each concept its professions (talent, skills, required skill, suggested
augments), Pride / Problem / Purpose and relationship suggestions, concept abilities and starting gear rows. The
manifest points the system at it with `"flags": { "terminal-state": { "chargen": "chargen.json" } }`. Gear rows name
items in this module's packs; `npm test` checks every name and filter resolves.

## Critical injury tables

The system draws crits from **world** Roll Tables named `Crit: <Location>` and `Crit: Mental`. Import them once per world:
open the **Roll Tables** pack (Compendium sidebar, *Terminal State* folder), right-click it and choose
**Import All Content**, or drag the five `Crit:` tables into the Roll Tables sidebar. Keep the names as they are
(or rename them to match the system's *Crit table prefix* setting if you changed it).

Each physical table shows the Piercing, Slashing and Blunt result for the roll together; every result links to its
Injury item so the GM can drag it straight onto the character sheet.

## Editing the content

`packs/_source/<pack>/*.json` is the source of truth (one file per document, in the
[foundryvtt-cli](https://github.com/foundryvtt/foundryvtt-cli) format). The LevelDB folders in `packs/<pack>` are what
Foundry loads and are committed so the module installs straight from GitHub.

```sh
npm install
npm run build     # packs/_source -> packs (LevelDB)
npm test          # checks ids, keys, item fields against the system's data models, crit table coverage
npm run extract   # packs -> packs/_source, after editing the compendiums inside Foundry
```

Close Foundry (or at least the world) before `npm run build`, since Foundry keeps the pack databases open.

## Preparing a marketplace release

The module is laid out as a self-contained premium-content module that depends only on the system:

- Bump `version` in `module.json`, then publish a GitHub release tagged `vX.Y.Z`. The release workflow stamps the
  version and release URLs into `module.json` and attaches `module.json` and `terminal-state-compendium.zip`
  (without `packs/_source` or the build tooling).
- For Foundry's premium content system, set `"protected": true` in `module.json` and supply the package through the
  Foundry package admin rather than a public download URL.
- Add cover and thumbnail art under `assets/` and reference it in `module.json` → `media`, and replace the core
  Foundry icons used for item images if the publisher has their own.

## Licence

See [LICENSE.md](LICENSE.md).
