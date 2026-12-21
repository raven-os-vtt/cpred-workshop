// CPR V13 Fixes
// Fix 1: real Gregorian world calendar from 1970.
// Why: Foundry V13 added a built-in world calendar ("Simplified Gregorian", years counted from 0,
// simplified leap days). Pneuma Crew Tools 2.x reads that calendar when it exists, so the same
// worldTime that Simple Calendar shows as 8 Aug 2045 appeared in Crew Tools as 26 Aug 0075.
// On V12 Crew Tools used plain JavaScript dates (real Gregorian from 1970), which this restores.

const MODULE = "cpr-v13-fixes";

// Weekdays: the world's Simple Calendar ("Night City 2045") does not count weekdays continuously
// (e.g. 8 Aug 2045 is a Monday there, 7 Sep 2045 a Sunday), so ask Simple Calendar for the weekday
// when it is running, so Crew Tools and Simple Calendar always agree. Otherwise use real weekdays.
const weekdayCache = new Map(); // day number -> weekday index (Simple Calendar lookups are slow)
let askingSC = false; // guard: never recurse if Simple Calendar ever reads Foundry's calendar
function simpleCalendarWeekday(t, days) {
  const dayNo = Math.floor(t / 86400);
  if (weekdayCache.has(dayNo)) return weekdayCache.get(dayNo);
  if (askingSC) return null;
  askingSC = true;
  try {
    const api = globalThis.SimpleCalendar?.api;
    if (!api?.timestampToDate) return null;
    const d = api.timestampToDate(t);
    const name = api.getAllWeekdays?.()?.[d?.dayOfTheWeek]?.name;
    let i = -1;
    if (name) i = days.findIndex(x => game.i18n.localize(x.name) === name || x.name === name);
    if (i < 0 && Number.isInteger(d?.dayOfTheWeek)) i = d.dayOfTheWeek % days.length;
    if (i < 0) return null;
    if (weekdayCache.size > 5000) weekdayCache.clear();
    weekdayCache.set(dayNo, i);
    return i;
  } catch { return null; } finally { askingSC = false; }
}

class RealGregorianCalendar extends foundry.data.CalendarData {
  timeToComponents(time = 0) {
    const yearZero = this.years?.yearZero ?? 1970;
    const t = Math.round(time);
    const d = new Date(t * 1000);
    const y = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const leapYear = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    let season = 0;
    (this.seasons?.values ?? []).forEach((s, i) => {
      if (s.monthStart == null || s.monthEnd == null) return;
      const a = s.monthStart - 1, b = s.monthEnd - 1;
      if (a <= b ? (month >= a && month <= b) : (month >= a || month <= b)) season = i;
    });
    const nDays = this.days?.values?.length || 7;
    return {
      year: y - yearZero,
      day: Math.floor((d.getTime() - Date.UTC(y, 0, 1)) / 86400000),
      month,
      dayOfMonth: d.getUTCDate() - 1,
      dayOfWeek: simpleCalendarWeekday(t, this.days?.values ?? []) ?? (((Math.floor(t / 86400) % nDays) + nDays + 3) % nDays), // 1970-01-01 was a Thursday
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      season,
      leapYear
    };
  }

  componentsToTime(c = {}) {
    const y = (c.year ?? 0) + (this.years?.yearZero ?? 1970);
    const ms = (c.month != null)
      ? Date.UTC(y, c.month, (c.dayOfMonth ?? 0) + 1)
      : Date.UTC(y, 0, 1) + (c.day ?? 0) * 86400000;
    return ms / 1000 + (c.hour ?? 0) * 3600 + (c.minute ?? 0) * 60 + (c.second ?? 0);
  }
}

function applyCalendar() {
  CONFIG.time.worldCalendarClass = RealGregorianCalendar;
  CONFIG.time.worldCalendarConfig.years.yearZero = 1970;
}

Hooks.once("init", applyCalendar);
// If the Simple Calendar configuration changes, forget cached weekdays.
Hooks.on("updateSetting", (setting) => { if (String(setting?.key ?? "").startsWith("foundryvtt-simple-calendar")) weekdayCache.clear(); });
Hooks.once("setup", () => {
  if (!(game.time.calendar instanceof RealGregorianCalendar)) {
    applyCalendar();
    game.time.initializeCalendar();
  }
  console.log(`${MODULE} | world calendar: real Gregorian from 1970`);
});
