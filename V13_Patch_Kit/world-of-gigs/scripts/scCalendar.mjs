// Simple Calendar (foundryvtt-simple-calendar 2.4.x) integration. Everything degrades to no-ops without it.
import { MODULE_ID } from './constants.mjs';
import { dayOffset } from './logic/calendarMap.mjs';

// V13 patch (Mournfall CPR): also accept Simple Calendar Reborn (V13 fork, same SimpleCalendar.api).
const api = () => ((game.modules.get('foundryvtt-simple-calendar')?.active || game.modules.get('foundryvtt-simple-calendar-reborn')?.active) ? globalThis.SimpleCalendar?.api : null);
export const scAvailable = () => !!api();

/** Timestamp of 00:00 on the current in-world day. */
export function todayStart() {
  const a = api();
  const now = a.currentDateTime();
  return a.dateToTimestamp({ year: now.year, month: now.month, day: now.day, hour: 0, minute: 0, seconds: 0 });
}

export function plusDays(ts, days) {
  return days ? api().timestampPlusInterval(ts, { day: days }) : ts;
}

export function dateLabel(ts) {
  const a = api();
  if (!a || ts == null) return '';
  const f = a.formatTimestamp(ts);
  return typeof f === 'string' ? f : f.date;
}

const asDate = ts => {
  const d = api().timestampToDate(ts);
  return { year: d.year, month: d.month, day: d.day, hour: 0, minute: 0, seconds: 0 };
};

/** Calendar timestamps for a pinned gig. */
export function gigTimes(gig) {
  if (!gig.anchor || !scAvailable()) return null;
  return {
    posted: plusDays(gig.anchor.ts, dayOffset(gig.anchor, gig.postedWeek, gig.postedDay)),
    claimed: gig.claimedWeek ? plusDays(gig.anchor.ts, dayOffset(gig.anchor, gig.claimedWeek, gig.claimedDay)) : null
  };
}

function noteHtml(gig, times) {
  const link = gig.journalId ? `<p>@UUID[JournalEntry.${gig.journalId}]{Open gig journal}</p>` : '';
  const status = gig.status === 'rival' && times?.claimed
    ? `<p><strong>Taken by a rival crew:</strong> ${dateLabel(times.claimed)}</p>`
    : gig.status === 'players' ? '<p><strong>Taken by the players.</strong></p>' : '';
  return `${link}<p><em>${foundry.utils.escapeHTML?.(gig.pitch) ?? gig.pitch}</em></p>${status}`
    + `<p>Heat ${gig.heat} — ${gig.heatText}</p>`;
}

const noteTitle = gig => `Gig: ${gig.fixerName} — ${gig.types.map(t => t.name).join(' → ')}`;

async function gmOnly(entry) {
  const ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
  for (const u of game.users) ownership[u.id] = u.isGM ? CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER : CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE;
  await entry.update({ ownership });
}

/** Every Simple Calendar note this module created for a gig (found by flag, so lost ids don't leave orphans). */
export function isScNote(j) {
  if (j.getFlag?.(MODULE_ID, 'role') === 'scNote') return true;
  const pages = j.pages?.contents ?? j.pages ?? [];
  // 1.2.0-1.4.1 notes: gigId flag but none of the gig journal's page roles
  if (j.getFlag?.(MODULE_ID, 'gigId') && !pages.some(p => p.getFlag?.(MODULE_ID, 'role'))) return true;
  // notes orphaned before their flags were written: title and body are ours
  return /^Gig: /.test(j.name ?? '') && pages.some(p => String(p.text?.content ?? '').includes('<p>Heat '));
}

export function notesForGig(gigId) {
  return game.journal.filter(j => isScNote(j) && j.getFlag?.(MODULE_ID, 'gigId') === gigId);
}

/** Create or refresh the GM-only Simple Calendar note for a pinned gig. Mutates gig.scNoteId. */
export async function syncNote(gig) {
  const times = gigTimes(gig);
  if (!times) return false;
  let existing = gig.scNoteId ? game.journal.get(gig.scNoteId) : null;
  existing ??= notesForGig(gig.id)[0] ?? null;
  const content = noteHtml(gig, times);
  if (existing) {
    gig.scNoteId = existing.id;
    const page = existing.pages.contents[0];
    if (existing.name !== noteTitle(gig)) await existing.update({ name: noteTitle(gig) });
    if (page && page.text?.content !== content) await page.update({ 'text.content': content });
    return false;
  }
  const date = asDate(times.posted);
  const entry = await api().addNote(noteTitle(gig), content, date, date, true, 0, [], 'active', null, [], []);
  if (!entry) return false;
  // Record the link first: if a later step fails, cleanup can still find and remove this note.
  gig.scNoteId = entry.id;
  await entry.setFlag(MODULE_ID, 'gigId', gig.id);
  await entry.setFlag(MODULE_ID, 'role', 'scNote');
  try { await gmOnly(entry); } catch (err) { console.warn(`${MODULE_ID} | could not make the calendar note GM-only`, err); }
  return true;
}

async function deleteNote(entry) {
  if (!entry || !game.journal.get(entry.id)) return;
  let ok = false;
  try { ok = api()?.removeNote ? await api().removeNote(entry.id) : false; } catch (err) { console.debug(`${MODULE_ID} | SC removeNote`, err); }
  if (game.journal.get(entry.id)) await entry.delete();
  return ok;
}

/** Delete the calendar note(s) for a gig (stored id and anything flagged for it). */
export async function removeNote(gig) {
  const notes = new Map(notesForGig(gig.id).map(j => [j.id, j]));
  const stored = gig.scNoteId ? game.journal.get(gig.scNoteId) : null;
  if (stored) notes.set(stored.id, stored);
  for (const j of notes.values()) await deleteNote(j);
}

/** Delete calendar notes whose gig is no longer on the board. Returns the number removed. */
export async function sweepOrphanNotes(liveGigIds) {
  const live = new Set(liveGigIds);
  const orphans = game.journal.filter(j => isScNote(j) && !live.has(j.getFlag?.(MODULE_ID, 'gigId')));
  for (const j of orphans) await deleteNote(j);
  return orphans.length;
}
