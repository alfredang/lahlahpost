// Times as the visitor's own clock shows them. Browser only: on the server these
// would all be in the server's zone (see useHydrated).

/** "Asia/Singapore (GMT+8)" */
export function zoneLabel(): string {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const offset = new Intl.DateTimeFormat("en-GB", { timeZoneName: "shortOffset" }).formatToParts().find((p) => p.type === "timeZoneName")?.value;
  return offset && offset !== timeZone ? `${timeZone} (${offset})` : timeZone;
}

/** "Tue, 5 Jan, 9:00 am" in the visitor's own format */
export const shortWhen = (iso: string | Date) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const longWhen = (iso: string | Date) => new Date(iso).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });

const pad = (n: number) => String(n).padStart(2, "0");

/** The day as "2027-01-05", for links and the time picker. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The picker's "YYYY-MM-DDTHH:mm". */
export const pickerValue = (iso: string | Date) => {
  const d = new Date(iso);
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 9 am on that day, or the next half hour when that has passed. "" for a day that is over. */
export function startOfDay(day: string | undefined): string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  const nine = new Date(`${day}T09:00`);
  if (isNaN(nine.getTime())) return "";
  const half = 30 * 60_000;
  const next = new Date(Math.ceil((Date.now() + 5 * 60_000) / half) * half);
  const at = nine > next ? nine : next;
  return dayKey(at) === day ? pickerValue(at) : "";
}

export const hasPassed = (value: string) => new Date(value).getTime() <= Date.now();
