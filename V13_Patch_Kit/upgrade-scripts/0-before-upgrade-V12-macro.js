// V13 UPGRADE, STEP 0. Run in the V12 world, as GM, BEFORE upgrading.
// How: Macro bar > new macro > Type: Script > paste this > Execute.
// What it does: saves the list of active modules and the active scene into a journal entry
// called "V13 Upgrade Data" (Foundry's V13 migration switches every module off; script 2 uses
// this list to switch the right ones back on). Changes nothing else.
(async () => {
  if (!game.user.isGM) return ui.notifications.error("Run this as the GM.");
  const cfg = game.settings.get("core", "moduleConfiguration");
  const activeModules = Object.entries(cfg).filter(([, on]) => on).map(([id]) => id).sort();
  const data = {
    savedAt: new Date().toISOString(),
    foundry: game.version,
    system: `${game.system.id} ${game.system.version}`,
    activeModules,
    activeSceneId: game.scenes.active?.id ?? null,
    activeSceneName: game.scenes.active?.name ?? null,
    modulesApplied: false,
    calendarMigrated: false
  };
  let je = game.journal.getName("V13 Upgrade Data");
  if (je) await je.update({ "flags.world.v13upgrade": data });
  else je = await JournalEntry.create({ name: "V13 Upgrade Data", flags: { world: { v13upgrade: data } } });

  const warnings = [];
  const stuck = game.actors.filter(a => a.getFlag("world", "cprLoadoutNativeTransferV1")).map(a => a.name);
  if (stuck.length) warnings.push(`Unfinished Loadout transfer on: ${stuck.join(", ")}. Open Loadout > Recovery for them before upgrading.`);
  const scNotes = game.journal.filter(j => j.flags?.["foundryvtt-simple-calendar"]).length;

  const html = `<p>Saved <b>${activeModules.length}</b> active modules and the active scene
    (<b>${data.activeSceneName ?? "none"}</b>) to the journal entry <b>V13 Upgrade Data</b>.</p>
    <p>Simple Calendar notes found: <b>${scNotes}</b> (script 2 moves them to Simple Calendar Reborn).</p>
    ${warnings.map(w => `<p style="color:#c33"><b>Check:</b> ${w}</p>`).join("")}
    <p>Next: make a full snapshot (Setup &gt; Backups &gt; Create Snapshot), then upgrade.</p>`;
  const D = foundry.applications?.api?.DialogV2;
  if (D) await D.prompt({ window: { title: "V13 upgrade: step 0 done" }, content: html });
  else new Dialog({ title: "V13 upgrade: step 0 done", content: html, buttons: { ok: { label: "OK" } } }).render(true);
})();
