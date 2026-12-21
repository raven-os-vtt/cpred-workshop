// CPR: World of Gigs — entry point.
import { MODULE_ID } from './constants.mjs';
import { seedAll } from './seeder.mjs';
import { openBoard } from './board.mjs';
import * as actions from './actions.mjs';
import { getState, getLibrary, getDataset, loadLibrary, librarySource, LIB_PATH } from './data.mjs';
import { importText, clearLibrary } from './importer.mjs';
import { TAG_NAMES } from './logic/cwnParse.mjs';
import { registerBridge, syncMap, unpublishAll, ncmActive } from './ncmBridge.mjs';
import { resetEncounters } from './encounterData.mjs';
import { resetClients } from './clientData.mjs';
import { registerAgentTake } from './agentTake.mjs';

Hooks.once('init', () => {
  game.settings.register(MODULE_ID, 'board', { scope: 'world', config: false, type: Object, default: {} });
  game.settings.register(MODULE_ID, 'library', { scope: 'world', config: false, type: Object, default: {} });
  game.settings.register(MODULE_ID, 'ncmPublish', {
    name: 'Publish gigs to the Night City Map Agent',
    hint: 'Gigs that are on the street now appear in the Agent phone (Gigs tab), where players can take them. Fixers on the Gig Board become Agent contacts. Nothing is placed on the map. Needs the Night City Map module.',
    scope: 'world', config: true, type: Boolean, default: true,
    onChange: v => { if (v) syncMap(); else unpublishAll(); }
  });
  game.settings.register(MODULE_ID, 'ncmText', {
    name: 'Fixers text the pitch (Night City Map Agent)',
    hint: 'When a gig comes onto the street, its fixer sends the suggested pitch as an Agent message to the players who have that fixer as a contact. Off: the gig only appears in the Gigs tab.',
    scope: 'world', config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, 'ncmFixerOnly', {
    name: 'Fixer contacts and texts: Fixer PCs only (Night City Map Agent)',
    hint: 'Board fixers appear as Agent contacts, and text their pitches, only to players whose character has the Fixer role. Updated automatically when a PC gains or loses the role. Off: everyone sees them and you set visibility in the Agent.',
    scope: 'world', config: true, type: Boolean, default: true,
    onChange: () => syncMap({ announce: false })
  });
  game.settings.register(MODULE_ID, 'autoCleanup', {
    name: 'Clear gigs rival crews have taken',
    hint: 'When the in-world date passes a rival crew\'s claim date, that gig, its journal and its Simple Calendar note are deleted automatically. Gigs the players took are never touched.',
    scope: 'world', config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, 'encounterPack', {
    name: 'Encounter tables compendium',
    hint: 'Chosen on the Gig Board, Tables tab.',
    scope: 'world', config: false, type: String, default: '',
    onChange: () => { resetEncounters(); if (game.user.isGM) actions.refreshAllGigs({ rederive: true }); }
  });
  registerBridge();
  loadTemplates([`modules/${MODULE_ID}/templates/gig-board.hbs`]);

  game.modules.get(MODULE_ID).api = {
    openBoard,
    advanceWeek: () => actions.advance(1),
    pinToToday: () => actions.pinToToday(),
    setTier: (id, tier) => actions.setTier(id, tier),
    cleanup: opts => actions.cleanup(opts),
    simulateMonth: () => actions.advance(4),
    importText,
    clearLibrary,
    reseed: seedAll,
    syncMap: () => syncMap(),
    unpublishMap: () => unpublishAll(),
    /** Console diagnostics: game.modules.get('world-of-gigs').api.report() */
    async report() {
      const state = getState();
      const lib = await loadLibrary({ force: true });
      const ds = await getDataset();
      const out = {
        version: game.modules.get(MODULE_ID).version,
        foundry: game.version,
        system: `${game.system.id} ${game.system.version}`,
        week: state.week,
        fixers: state.fixers.map(f => `${f.name} (rank ${f.rank}${f.active === false ? ', inactive' : ''})`),
        gigs: state.gigs.length,
        byStatus: state.gigs.reduce((m, g) => ({ ...m, [g.status]: (m[g.status] ?? 0) + 1 }), {}),
        tagsImported: `${TAG_NAMES.filter(n => lib.tags?.[n]).length}/${TAG_NAMES.length}`,
        typeTablesImported: `${Object.values(lib.typeTables ?? {}).flat().length}/54`,
        libraryFile: `${LIB_PATH} (${librarySource()})`,
        nightCityMap: ncmActive() ? (game.settings.get(MODULE_ID, 'ncmPublish') ? 'publishing' : 'off') : 'not active',
        borrowedTables: Object.entries(ds.types).flatMap(([t, s]) => s.filter(x => x.borrowedFrom).map(x => `${t} d${x.die}`)),
        seed: game.user.isGM ? await seedAll() : 'GM only'
      };
      console.log(`${MODULE_ID} | report`, out);
      return out;
    }
  };
});

Hooks.once('ready', async () => {
  if (!game.user.isGM) return;
  registerAgentTake();
  await loadLibrary();
  if (game.users.activeGM?.id !== game.user.id) return;
  setTimeout(async () => {
    try { await actions.refreshAllGigs({ rederive: true }); } catch (err) { console.error(`${MODULE_ID} | gig upgrade failed`, err); }
    syncMap({ announce: false });
  }, 3000);
  try { await seedAll(); }
  catch (err) { console.error(`${MODULE_ID} | compendium seeding failed`, err); ui.notifications.error('World of Gigs: could not update its compendiums (see console).'); }
});

for (const h of ['createRollTable', 'updateRollTable', 'deleteRollTable', 'createTableResult', 'updateTableResult', 'deleteTableResult']) {
  Hooks.on(h, doc => {
    const table = doc.documentName === 'RollTable' ? doc : doc.parent;
    if (!table?.pack || !game.user.isGM) return;
    if (/^WoG Clients: /.test(table.name)) { resetClients(); scheduleRefresh(); }
    else resetEncounters();
  });
}
let refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => actions.refreshAllGigs({ rederive: true }), 1500);
}

// V13 patch (Mournfall CPR): renderChatMessage (jQuery) is deprecated in V13; use renderChatMessageHTML (HTMLElement).
Hooks.on('renderChatMessageHTML', (message, html) => {
  if (!message.getFlag(MODULE_ID, 'card')) return;
  const btn = html.querySelector('[data-action="wog-open-board"]');
  if (!btn) return;
  if (!game.user.isGM) btn.remove();
  else btn.addEventListener('click', ev => { ev.preventDefault(); openBoard(); });
});
