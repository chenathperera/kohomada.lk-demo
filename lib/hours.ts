export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];
/** Times are "HH:MM". Closing before opening means the business closes the next day. */
export type Hours = { days: Day[]; open24: boolean; opens: string | null; closes: string | null };

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** "20:30" becomes "8:30 PM". */
export function formatTime(time: string): string {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? 'AM' : 'PM'}`;
}

export const isOvernight = (hours: Hours) =>
  !hours.open24 && Boolean(hours.opens && hours.closes) && minutes(hours.closes!) < minutes(hours.opens!);

export type HoursText = { days: Record<Day, string>; everyDay: string; open24: string; nextDay: string };
export const HOURS_TEXT_EN: HoursText = {
  days: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
  everyDay: 'Every day', open24: 'Open 24 hours', nextDay: 'next day',
};

/** "Mon – Sat, 8:30 AM – 8:00 PM" */
export function formatHours(hours: Hours, text: HoursText = HOURS_TEXT_EN): string {
  const runs: number[][] = [];
  for (const index of DAYS.map((day, i) => (hours.days.includes(day) ? i : -1)).filter(i => i >= 0)) {
    const run = runs.at(-1);
    if (run && run.at(-1) === index - 1) run.push(index); else runs.push([index]);
  }
  const label = (i: number) => text.days[DAYS[i]];
  const days = hours.days.length === 7 ? text.everyDay : runs
    .map(run => run.length > 2 ? `${label(run[0])} – ${label(run.at(-1)!)}` : run.map(label).join(', ')).join(', ');
  if (hours.open24 || !hours.opens || !hours.closes) return `${days}, ${text.open24}`;
  return `${days}, ${formatTime(hours.opens)} – ${formatTime(hours.closes)}${isOvernight(hours) ? ` (${text.nextDay})` : ''}`;
}

/** Whether the business is open at `now` in Sri Lanka, and when it closes. */
export function openState(hours: Hours, now = new Date()): { open: boolean; until: string | null } {
  // Sri Lanka is UTC+5:30 all year.
  const local = new Date(now.getTime() + 330 * 60_000);
  const today = (local.getUTCDay() + 6) % 7, time = local.getUTCHours() * 60 + local.getUTCMinutes();
  const opensOn = (index: number) => hours.days.includes(DAYS[index]);
  if (hours.open24 || !hours.opens || !hours.closes) return { open: opensOn(today), until: null };
  const opens = minutes(hours.opens), closes = minutes(hours.closes);
  const open = closes > opens
    ? opensOn(today) && time >= opens && time < closes
    : (opensOn(today) && time >= opens) || (opensOn((today + 6) % 7) && time < closes);
  return { open, until: open ? formatTime(hours.closes) : null };
}
