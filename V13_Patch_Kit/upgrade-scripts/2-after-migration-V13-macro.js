// V13 UPGRADE, STEP 2. Run in the V13 world, as GM, AFTER the world and RED migrations finish.
// How: Macro bar > new macro > Type: Script > paste this > Execute. Run it again after each reload
// until it says "All done" (normally 2 runs).
//   Run 1: switches modules back on (Foundry's migration turned them all off), using the list
//          saved by step 0, with the V13 replacements applied. Then reloads.
//   Run 2: moves Simple Calendar settings and notes to Simple Calendar Reborn, re-activates the
//          scene that was active on V12. Then reloads.
// Safe to re-run: each part records that it is done and is skipped next time.
(async () => {
  if (!game.user.isGM) return ui.notifications.error("Run this as the GM.");

  // Modules not used on V13 (replaced, or unused in this world). See the upgrade guide.
  const DROP = ["better-rolltables", "npc-generator-for-cp-red-foundry", "nc-net-security", "df-active-lights",
    "cyberpunkred-customizer", "cyberpunkred-armor-ablates-easier", "CPRED-Fan-Compendium", "foundryvtt-simple-calendar"];
  const ADD = ["foundryvtt-simple-calendar-reborn", "cpr-v13-fixes", "pneuma-nettools", "raven-os-go-bag"];
  // Used only if step 0 was not run: the module set tested on V13 (18 Dec 2026).
  const FALLBACK = ["advanced-macros","autoanimations","autocomplete-whisper","betterroofs","boss-splash","color-picker",
    "cpr-everyday-items","cpr-group-roll","cpr-loadout-manager","cpr-source-links","cpr-v13-fixes",
    "cyberpunk-red-statskill-points-counters","cyberpunk-red-vehicles","cyberpunk-red-wizards","cyberpunkred-importer",
    "dd-import","dfreds-droppables","dice-calculator","dice-so-nice","diwako-cpred-additions","edgerunners-mission-kit-v11",
    "fast-flip","force-client-settings","foundry-rss-scroller","foundry-vtt-content-parser","foundryvtt-simple-calendar-reborn",
    "fxmaster","gm-vision","image-hover","item-piles","jb2a_patreon","levels","lib-dfreds-ui-extender","lib-wrapper",
    "miskasmaps-cyberpunk","miskasmaps-cyberpunk2","miskasmaps-cyberpunk3","monks-active-tiles","monks-little-details",
    "moonlight-maps-sci-fi-open-parking-lot","moonlight-maps-sci-fi-parking-lot","narrator-tools",
    "night-city-gang-and-corp-mook-pack","night-city-map","patrol","pdf-pager","pneuma-combattools","pneuma-crewtools",
    "pneuma-nettools","pneuma-scenetools","pneuma-visualtools","popout","quick-insert","raven-crew-hq","raven-os-go-bag","raven-os-interface-core",
    "remote-highlight-ui","roll-from-compendium","roll-table-importer","sannos-super-cyberpunk-extras","scaleGrid",
    "sequencer","simple-weather-night-city","socketlib","solutionmaps-freebies","tabletop-rpg-music",
    "tabletop-rpg-music-filter","ticket-to-the-afterlife","tile-scroll","token-health","token-variants","tokenmagic",
    "torch","vtta-tokenizer","wall-height","world-of-gigs"];

  const OLD = "foundryvtt-simple-calendar", NEW = "foundryvtt-simple-calendar-reborn";
  const say = async (title, html) => foundry.applications.api.DialogV2.prompt({ window: { title }, content: html, position: { width: 520 } });
  const reload = () => foundry.utils.debouncedReload();

  let je = game.journal.getName("V13 Upgrade Data");
  if (!je) je = await JournalEntry.create({ name: "V13 Upgrade Data", flags: { world: { v13upgrade: { activeModules: FALLBACK, usedFallback: true } } } });
  const state = foundry.utils.deepClone(je.getFlag("world", "v13upgrade") ?? {});
  const save = (patch) => je.setFlag("world", "v13upgrade", Object.assign(state, patch));

  // ---- Run 1: modules ----
  if (!state.modulesApplied) {
    const wanted = [...new Set([...(state.activeModules ?? FALLBACK), ...ADD])].filter(id => !DROP.includes(id));
    const installed = wanted.filter(id => game.modules.has(id));
    const missing = wanted.filter(id => !game.modules.has(id));
    const cfg = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
    for (const id of installed) cfg[id] = true;
    for (const id of DROP) if (id in cfg) cfg[id] = false;
    await game.settings.set("core", "moduleConfiguration", cfg);
    await save({ modulesApplied: true, modulesMissing: missing });
    await say("V13 upgrade: modules switched on", `
      <p>Switched on <b>${installed.length}</b> modules${state.usedFallback ? " (from the tested list: step 0 was not run)" : " (from the list saved on V12)"}.</p>
      ${missing.length ? `<p style="color:#c33"><b>Not installed, so left off:</b> ${missing.join(", ")}.<br>Install them, then switch them on in Manage Modules.</p>` : ""}
      <p>Off for good: ${DROP.join(", ")}.</p>
      <p><b>Press OK to reload, then run this macro again.</b></p>`);
    return reload();
  }

  const report = [];

  // ---- Run 2: Simple Calendar -> Simple Calendar Reborn ----
  if (!state.calendarMigrated) {
    if (!game.modules.get(NEW)?.active) {
      return say("V13 upgrade: waiting", `<p>Simple Calendar Reborn is not active. Install it (step 1), switch it on in Manage Modules, reload, then run this macro again.</p>`);
    }
    const root = game.folders.find(f => f.type === "JournalEntry" && f.getFlag(NEW, "root"));
    if (!root) {
      return say("V13 upgrade: waiting", `<p>Simple Calendar Reborn has not created its notes folder yet. Reload once more, then run this macro again.</p>`);
    }
    // 1) Calendar settings (stored by the old module, read straight from the world's saved settings).
    let copied = 0;
    for (const key of ["global-configuration", "calendar-configuration", "active-calendar"]) {
      const doc = game.settings.storage.get("world").find(s => s.key === `${OLD}.${key}`);
      if (!doc) continue;
      let v = doc.value;
      if (typeof v === "string") { try { v = JSON.parse(v); } catch { /* keep string */ } }
      await game.settings.set(NEW, key, v);
      copied++;
    }
    // 2) Notes: copy the note data flag and move each note into Reborn's notes folder.
    const notes = game.journal.filter(j => j.flags?.[OLD]);
    const updates = notes.map(j => ({ _id: j.id, folder: root.id, [`flags.${NEW}`]: foundry.utils.deepClone(j.flags[OLD]) }));
    if (updates.length) await JournalEntry.updateDocuments(updates);
    await save({ calendarMigrated: true });
    report.push(`Calendar: copied ${copied} of 3 settings and moved ${updates.length} notes to Simple Calendar Reborn.`);
  } else report.push("Calendar: already migrated.");

  // ---- Active scene ----
  if (!game.scenes.active) {
    const s = game.scenes.get(state.activeSceneId);
    if (s) { await s.activate(); report.push(`Scene: re-activated "${s.name}".`); }
    else report.push(`<span style="color:#c33">Scene: no active scene. Activate one in the Scenes tab.</span>`);
  } else report.push(`Scene: "${game.scenes.active.name}" is active.`);

  // ---- Checks ----
  const sc = globalThis.SimpleCalendar?.api?.currentDateTimeDisplay?.();
  const crew = game.modules.get("pneuma-crewtools")?.api?.calendar?.getDate?.();
  if (sc) report.push(`Date: Simple Calendar ${sc.date} ${sc.time}; Crew Tools ${crew ?? "n/a"} (these should be the same day once reloaded).`);
  const fixes = game.modules.get("cpr-v13-fixes");
  if (!fixes?.active) report.push(`<span style="color:#c33">cpr-v13-fixes is not active: Crew Tools will show the wrong year and spare ammo in lockers is not protected. Upload it from the package and switch it on.</span>`);
  else if (foundry.utils.isNewerVersion("1.4.0", fixes.version)) report.push(`<span style="color:#c33">cpr-v13-fixes is ${fixes.version}; 1.4.0 or newer is needed (ammo guard, cyberware guard, actor create fixes). Copy the folder from the package again and reload.</span>`);
  const lm = game.modules.get("cpr-loadout-manager"), bag = game.modules.get("raven-os-go-bag");
  if (!lm?.active || foundry.utils.isNewerVersion("0.3.10", lm.version)) report.push(`<span style="color:#c33">Loadout Manager is ${lm ? lm.version + (lm.active ? "" : " (off)") : "not installed"}; 0.3.10 or newer is needed. Run step 1 again, then switch it on in Manage Modules.</span>`);
  if (!bag?.active) report.push(`<span style="color:#c33">Go-Bag (Weight & Bags) is ${bag ? "off" : "not installed"}. Run step 1 again, then switch it on in Manage Modules.</span>`);
  const stuck = game.actors.filter(a => a.getFlag("world", "cprLoadoutNativeTransferV1")).map(a => a.name);
  if (stuck.length) report.push(`<span style="color:#c33">Unfinished Loadout transfer on: ${stuck.join(", ")}.</span>`);
  if (state.modulesMissing?.length) report.push(`<span style="color:#c33">Still missing from run 1: ${state.modulesMissing.join(", ")}.</span>`);

  await say("V13 upgrade: All done", `<ul>${report.map(r => `<li>${r}</li>`).join("")}</ul><p>Press OK to reload. Then do the smoke test in the upgrade guide.</p>`);
  return reload();
})();
