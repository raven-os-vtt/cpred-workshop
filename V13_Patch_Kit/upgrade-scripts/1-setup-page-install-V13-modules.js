// V13 UPGRADE, STEP 1. Run on the V13 SETUP page (not inside a world), after "Update All".
// How: open the Setup page, press F12 > Console, paste this, press Enter. Takes 1-3 minutes.
// Why: these modules have V13 releases that Foundry's "Update All" can't find: for most, the LATEST
// release needs V14; Pneuma's V13 builds are published on separate links (checked 20 Dec 2026);
// NETTools is new and not installed yet. Our own Loadout Manager 0.3.10 and Go-Bag 0.6.0 come from
// their GitHub releases (raven-os-vtt); the Loadout Manager replaces the 0.2.3 copy on the server.
// This installs the exact V13 release of each.
(async () => {
  const PKGS = [
    ["levels", "https://github.com/theripper93/Levels/releases/download/6.1.0/module.json"],
    ["monks-little-details", "https://raw.githubusercontent.com/ironmonk108/monks-little-details/13.03/module.json"],
    ["monks-active-tiles", "https://raw.githubusercontent.com/ironmonk108/monks-active-tiles/13.06/module.json"],
    ["lib-dfreds-ui-extender", "https://github.com/DFreds/lib-dfreds-ui-extender/releases/download/v2.2.0/module.json"],
    ["dfreds-droppables", "https://github.com/DFreds/dfreds-droppables/releases/download/v5.4.0/module.json"],
    ["patrol", "https://github.com/theripper93/Patrol/releases/download/3.0.3/module.json"],
    ["narrator-tools", "https://github.com/elizeuangelo/fvtt-module-narrator-tools/releases/download/v1.0.1/module.json"],
    ["tokenmagic", "https://github.com/Feu-Secret/Tokenmagic/releases/download/0.7.6.3/module.json"],
    ["advanced-macros", "https://github.com/mclemente/fvtt-advanced-macros/releases/download/v2.3.0/module.json"],
    ["betterroofs", "https://github.com/theripper93/Better-Roofs/releases/download/3.0.0/module.json"],
    ["tile-scroll", "https://github.com/theripper93/tile-scroll/releases/download/4.0.0/module.json"],
    ["pdf-pager", "https://github.com/farling42/fvtt-pdf-pager/releases/download/13.0.6/module.json"],
    ["fast-flip", "https://github.com/Mr-Byte/fast-flip/releases/download/5.0.4/module.json"],
    ["foundryvtt-simple-calendar-reborn", "https://github.com/Fireblight-Studios/foundryvtt-simple-calendar/releases/download/v2.5.5/module.json"],
    ["pneuma-scenetools", "https://github.com/GMPneuma/PneumaSceneTools/releases/download/v2.0.5/module.json"],
    ["pneuma-combattools", "https://github.com/GMPneuma/PneumaCombatTools/releases/download/v2.0.10/module.json"],
    ["pneuma-visualtools", "https://github.com/GMPneuma/PneumaVisualTools/releases/download/v13-2.0.4/module.json"],
    ["pneuma-crewtools", "https://github.com/GMPneuma/PneumaCrewTools/releases/download/v2.0.7/module.json"],
    ["pneuma-nettools", "https://github.com/GMPneuma/PneumaNETTools/releases/download/v0.8.2/module.json"],
    ["cpr-loadout-manager", "https://github.com/raven-os-vtt/cpr-loadout-manager/releases/download/v0.3.10/module.json"],
    ["raven-os-go-bag", "https://github.com/raven-os-vtt/raven-os-go-bag/releases/download/v0.6.0/module.json"]
  ];
  if (typeof game?.installPackage !== "function") return console.error("Run this on the Foundry Setup page.");
  const results = [];
  for (const [id, manifest] of PKGS) {
    try {
      await game.installPackage({ type: "module", id, manifest });
      results.push([id, "OK"]);
    } catch (e) {
      results.push([id, "FAILED: " + (e?.message ?? e)]);
    }
  }
  console.table(results);
  const failed = results.filter(r => r[1] !== "OK");
  alert(failed.length ? `Done with ${failed.length} failure(s): ${failed.map(f => f[0]).join(", ")}. See console.` : `All ${PKGS.length} V13 modules installed.`);
})();
