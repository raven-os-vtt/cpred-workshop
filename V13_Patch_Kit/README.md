# V13 Patch Kit — Mournfall Cyberpunk RED world

Made 2026-12-18 while testing the V12 → V13 upgrade (Foundry 13.351, Cyberpunk RED-Core 0.93.2).
Full notes: project doc `docs/V13_UPGRADE_ASSESSMENT.md`. This file ships in the package as `Technical notes.md`; rebuild the package with `_build/build_package.py` (see `_build/HOW_TO_REBUILD.txt`).

These are **overlay files**: copy each folder here over the module folder of the same name in
`Data/modules/` **after** upgrading the server to V13. Each patch starts from the exact version on
Paul's server (2026-12-17 snapshot). Only the files listed below change. Do not apply on V12.

Patched manifests have no `manifest`/`download` URL, so Foundry won't "update" them back to the
V12-only originals.

| Module | Server version | Patched version | Files | What changed |
|---|---|---|---|---|
| `world-of-gigs` | 1.6.0 | 1.6.0-v13.1 | module.json, scripts/main.mjs, scripts/scCalendar.mjs | Chat card hook moved to `renderChatMessageHTML`; works with Simple Calendar Reborn. |
| `cyberpunk-red-statskill-points-counters` | 1.0.1 | 1.0.1-v13.1 | module.json, module.js | Hooks RED 0.93's V2 character sheet; no global selectors. |
| `cyberpunkred-importer` | 0.4.1 | 0.4.1-v13.1 | module.json, scripts/module.js, scripts/importers/items.js | "Import" added to the V13 sheet header menu; skips RED packs that no longer exist (`dlc_*`). Full import from cyberpunkred.com not tested (needs an export code). |
| `cpr-source-links` | 1.0.0 | 1.0.0-v13.1 | module.json, scripts/cpr-source-links.js | Builds PDF Pager links from RED 0.93's `system.sources` (book/page) on the V2 item sheet. |
| `simple-weather-night-city` | 0.3.12 | 0.3.12-v13.4 | module.json, scripts/index.js | Accepts Simple Calendar Reborn as its calendar; no false "attached mode" warning with Reborn. v13.3/v13.4: Scene Config "FX on" box and the detached-mode scene-controls button work on V13 (see below). |

Not in this kit (installed from their authors' V13 releases instead): see the assessment doc's
"Manual V13 installs" table (Levels 6.1.0, Monk's, Patrol, Token Magic, DFreds, Simple Calendar
Reborn 2.5.5, etc.).

## Our modules from GitHub: Loadout Manager 0.3.10 and Go-Bag 0.6.0 (2026-12-20)

- `raven-crew-hq`: the 0.4.11-v13.1 bridge folder has left this kit (Kieran moved it to `Backups\raven-crew-hq`).
  The HQ rebuild 1.0.0 goes in from its own GitHub release (DECISIONS 2026-12-20); its script 1 line is
  added when that release exists. Until then this package has no HQ module.

- The Loadout Manager's bridge patch (0.2.3-beta.v13.2) has left this kit. Script 1 now installs
  **`cpr-loadout-manager` 0.3.10** from its GitHub release (raven-os-vtt), replacing the 0.2.3 copy
  on the server. 0.3.10 already contains the bridge patch's install-tree fix
  (`flags.cyberpunk-red-core.cprInstallTree` on RED 0.93.x) and the sheet header button.
- Script 1 also installs **`raven-os-go-bag` 0.6.0** (Weight & Bags) from its first GitHub release.
  The two go in together (Kieran). Go-Bag needs Foundry 13 and RED-Core 0.93+, so it is V13-only.
- Script 2 switches Go-Bag on (it's new, so it isn't in step 0's list) and checks that the Loadout
  Manager is 0.3.10 or newer and active, and that Go-Bag is active.
- Both carry GitHub manifest URLs, so Foundry's Update button will offer later releases.
- Same day: Pneuma moved to its newest V13 releases (Scene 2.0.5, Combat 2.0.10, Crew 2.0.7, NETTools 0.8.2;
  Visual 2.0.4 unchanged). Tested on the V13 test copy: script 1 installs all 21 from GitHub; clean start;
  calendars match (8 Aug 2045); Crew HQ save gives a stash, default 2 (fixes 1.3.0/1.4.0 still apply);
  GM Dashboard, Player Hub, Patrol open; Ivars' attack dialog opens; 0 errors across 4,474 cyberware items.
- Old 0.2.3 loadouts are not migrated (DECISIONS 2026-12-19).
- Both release zips were checked file by file against the copies tested on the V13 test copy:
  identical apart from the manifest/download URLs in `module.json`.

## Night City Weather 0.3.12-v13.3 and v13.4 (2026-12-20)

**Problem.** Three V12-only paths in `scripts/index.js` (found with Scott's AI, Peri):
- Scene Config's "FX on" box (`renderSceneConfig`) read `element[0]`. On V13 the sheet is ApplicationV2, `element` is an HTMLElement, so the hook threw every time a GM opened Scene Config with "FX by scene" on (Paul's setting).
- The same hook used `app.object`, which V13 sheets don't have (`app.document`). The box would have read and changed the scene on the canvas, not the one being edited.
- The detached-mode button (`getSceneControlButtons`) used `controls.find()` / `tools.push()`. V13 passes both as objects keyed by name.

**What's changed.** The hook uses `app.document` and the HTMLElement; reads the edited scene's own flag (opening the dialog no longer writes a default flag onto any scene); doesn't inject the box twice. The button is added as `controls.notes.tools["simple-weather-night-city"]` with `order` and `onChange` (V12 array path kept).

**Tested on the V13 copy (2026-12-20, Lord Claude, Peon Claude):** box shows once on every tab and after re-renders; on the canvas scene it toggles FX live (FXMaster rain added and removed); on an inactive scene, toggle + Save changes only that scene (canvas scene's flag and effects unchanged); opening Scene Config writes no flag; detached mode: button in the Notes tools opens the weather window; attached mode (Paul's): panel on Simple Calendar Reborn, 8 Aug 2045, chat repost works, no button; player: panel shows, no errors. No console errors from the module.

**v13.4 (Kieran's decision):** on the scene shown on the canvas the box still acts at once (live FX). On any other scene it waits for Save, so closing Scene Config without saving changes nothing (upstream wrote at once on every scene). Tested on the V13 copy: inactive scene: toggle + close leaves no flag and reopens unchanged; untick + Save writes off, tick + Save writes on; no other scene changed. Canvas scene: on/off adds and removes FXMaster rain live. No console errors.

## New module: `cpr-v13-fixes` (1.4.0)

Copy the whole `cpr-v13-fixes` folder (in the package: `modules/cpr-v13-fixes`) into `Data/modules/` and enable it in the world (script 2 enables it and warns if it is older than 1.4.0). Files: `module.json`, `fixes.js` (calendar), `ammo-guard.js` (ammo guard, new in 1.1.0), `cyberware-guard.js` (cyberware guard, new in 1.2.0), `actor-create-return.js` (actor create fix, new in 1.3.0), `container-create-defaults.js` (container create defaults, new in 1.4.0).

### Ammo guard (1.1.0, `ammo-guard.js`)

- Problem in RED 0.93.2 (same code in 0.92.4): a loaded gun points at an ammo item, which is the normal spare stack. Drop a loaded gun into a locker that already has the same ammo and the gun gets linked to the locker's spare stack. Taking it out with the container's take button, selling it to a vendor, or deleting it with "delete installed items" ticked then deletes that whole stack. This is how Ivars' locker lost 24 Heavy Pistol (Basic), and 64 AP rounds in a repro.
- Fix: wraps `deleteEmbeddedDocuments` on RED's `CPRActor` (characters, mooks) and `CPRContainerActor` (lockers, stashes, shops). If a deletion includes a gun **and** an ammo stack loaded in it that still has rounds (amount > 0), the stack is kept and unlinked from the deleted gun. That's the rule RED's own drag-and-drop already uses.
- Unchanged: deleting an ammo stack by itself, empty (amount 0) stacks deleted with their gun, everything else RED does. The gun still arrives with its loaded rounds.
- If RED's files move in a future version, the guard logs a warning and shows the GM a notification ("ammo guard only partly installed") rather than failing silently.
- Tested on the V13 test copy with a copy of Ivars and his locker: drag in, drag out, take button, delete with and without installed items, Shutnik with upgrades + AP ammo (64 kept), a buyer with no matching stack, a character-side delete, empty stacks still deleted, a stack deleted on its own, Loadout 0.3.0 store/retrieve, then a Loadout store followed by the take button. All counts matched before and after.

### Cyberware guard (1.2.0, `cyberware-guard.js`)

- Problem: RED 0.93.2's `CyberwareDataModel#isInstalledInActor` walks up "installed in" links assuming every parent is cyberware. Ivars keeps six Memory Chips (cyberware) in a "ChipVault by SecSystems" (gear), so the walk throws `Cannot read properties of undefined (reading '0')`. Pneuma Combat Tools 2.0.8 calls it for every cyberware item before opening an attack, so **Ivars couldn't attack from his sheet at all** (Combat Tools 2.0.2 didn't call it).
- Fix: replaces that getter with the same walk, stopping at the first parent without an "installed in" link (or a loop). Same answer RED gives whenever its walk succeeds; chips in the ChipVault count as not installed in the body.
- Tested on the V13 test copy (Pneuma Combat 2.0.8): all 15 of Ivars' cyberware answer (9 implants installed, 6 chips not), 0 errors across every actor in the world, and a full attack from the sheet works (attack 22, damage 10, SP 7, HP 25 → 22, ablation 2). Only Ivars is affected in this world.

### Actor create fix (1.3.0, `actor-create-return.js`)

- Problem in RED 0.93.2 (same code in 0.92.4): `Actor.implementation.create(...)`, which Foundry's Create Actor dialog and modules use, can return nothing. Containers never return the actor (no `return`); mooks, Black ICE and demons don't even wait for it (no `await`/`return`); new characters can get a no-op update's empty result. Pneuma Crew Tools 2.0.5 creates new headquarters and "Upgrade Projects" containers this way, so `headquarters.save({name})` failed with "Cannot read properties of undefined (reading 'delete')". Plain `Actor.create(...)` isn't affected.
- Fix: wraps `create` on RED's six actor classes. The outermost call puts a marker in the create options; a `createActor` hook hands back the actor with that marker when RED returns nothing (waiting up to 15 s when RED didn't await). Nested calls pass through; RED's own create logic is unchanged.
- End condition: remove when RED-Core's actor classes return the created actor. Bug report draft: `0_Workshop\RED-Core bug report - Actor create returns nothing.md`.
- Tested on the V13 copy (installed 1.3.0, world relaunched): every actor type with and without `system` (container, mook, character, Black ICE, demon, vehicle) returns its actor; three parallel creates each get their own; plain `Actor.create` unchanged; Crew Tools `headquarters.save({name})` creates a new HQ and lists it. RED making such containers a shop owned by everyone is fixed in 1.4.0 (below).

### Container create defaults (1.4.0, `container-create-defaults.js`)

- Problem in RED 0.93.2 (same code in 0.92.4): `CPRContainerActor.create` always applies its "new container" defaults. With no `system` in the data it replaces the caller's `ownership` with default 3 (every player Owner), and it always calls `setContainerType("shop")` (items not free, players can't move/create/delete, players can sell). Crew Tools creates HQ storage as a stash with default ownership 2; it came out as a shop owned by everyone, so taking gear out would cost money. Duplicating a stash locker gave a shop too.
- Fix: only where the caller gave them, keep its choices. Caller gave `ownership` (no `system`) → an empty `system` is passed so RED skips its ownership/token defaults (token stays neutral unless set). Caller gave a `container-type` flag → RED's `setContainerType("shop")` for that new actor becomes `setContainerType(<caller's type>)`, so RED sets the matching permission flags.
- Unchanged: a container made from the sidebar (name and type only) is still a shop owned by everyone.
- End condition: remove when RED-Core applies its container defaults only where the data has none.
- Tested on the V13 copy (installed 1.4.0, world relaunched): sidebar-style → shop/default 3 (as before); Crew Tools-style → stash/default 2; ownership only → kept, shop; type only (loot) → loot; copy of Ivars' locker and Foundry's Duplicate → stash, all 17 items and ammo amounts copied; Crew Tools `headquarters.save({name})` → stash/default 2, listed, sheet opens.

### Calendar (`fixes.js`)

- Replaces Foundry V13's built-in "Simplified Gregorian" world calendar with a real Gregorian calendar counted from 1970.
- Without it, Pneuma Crew Tools 2.x shows 26 Aug **0075** while Simple Calendar shows 8 Aug 2045, which breaks downtime and payout dates (last payout is recorded as 2045-08-21).
- 1.0.1: weekdays come from Simple Calendar (the Night City 2045 calendar has its own weekday pattern); checked on 1,601 consecutive days, 0 mismatches. Note: Crew Tools' own top-left widget always prints real-world weekday names, so its weekday can still differ from Simple Calendar's; the dates agree.
- Tested: Crew Tools date = Simple Calendar date; Crew "advance 1 day" moves both calendars together; dates convert both ways exactly.

## Upgrade scripts (`upgrade-scripts/`)

| File | Where to run | What it does |
|---|---|---|
| `0-before-upgrade-V12-macro.js` | V12 world, as GM, before upgrading | Saves active modules + active scene to a journal entry "V13 Upgrade Data". Warns about unfinished Loadout transfers. |
| `1-setup-page-install-V13-modules.js` | V13 Setup page, F12 console, after Update All | Installs the 21 modules whose V13 release Update All can't find: the 14 from the assessment, plus Pneuma Scene 2.0.5, Combat 2.0.10, Visual 2.0.4, Crew 2.0.7 (V13 builds on separate links; newest as of 20 Dec 2026), the new Pneuma NETTools 0.8.2, and our Loadout Manager 0.3.10 and Go-Bag 0.6.0 (GitHub releases). |
| `2-after-migration-V13-macro.js` | V13 world, as GM, after migration (run twice) | Run 1: switches modules back on (with replacements). Run 2: Simple Calendar to Reborn (settings + notes), re-activates the scene, checks dates. |

Rehearsed on the V13 test copy on 18 Dec 2026: all modules off + notes reset, then scripts 0 and 2 restored the exact tested state (75 modules, 46 notes identical, calendar 08.08.2045, Crew Tools same date, scene re-activated).

## Trial on a PC first (`trial-on-pc/`, Windows)

| File | What it does |
|---|---|
| `V13-Trial-1-Download.bat` | Downloads the server's `Data` folder and `license.json` to `C:\FoundryV13Trial` with Windows' built-in `scp` (asks for the server login; read-only on the server). Falls back to instructions for Cyberduck/WinSCP. |
| `V13-Trial-2-Start.bat` | Starts Foundry V13 (Node build in `C:\FoundryV13Trial\app`) on http://localhost:30013 with its own data folder, so it can't touch the server or another local Foundry. |

Run script 0 on the server and return it to Setup before downloading. Then follow the guide from "Install the V13 module versions" on http://localhost:30013, putting the patched module folders (in the package: the folders in `modules/`) into `C:\FoundryV13Trial\Data\modules`.
