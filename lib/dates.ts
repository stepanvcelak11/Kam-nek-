import { DEFAULT_END_DATE, DEFAULT_START_DATE, TIMEZONE } from "./config";

const DAY = 86_400_000;

/** Dnešní datum (RRRR-MM-DD) v nastaveném časovém pásmu. */
export function todayISO(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function toUTC(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffDays(a: string, b: string) {
  return Math.round((toUTC(b) - toUTC(a)) / DAY);
}

export function addDays(iso: string, n: number) {
  return new Date(toUTC(iso) + n * DAY).toISOString().slice(0, 10);
}

// Aktuální období odloučení. Nastavuje ho CoupleProvider podle tabulky app_settings.
let period = { start: DEFAULT_START_DATE, end: DEFAULT_END_DATE };

export function setPeriod(start: string, end: string) {
  period = { start, end };
}
export const startDate = () => period.start;
export const endDate = () => period.end;

/** Celkový počet dní odloučení. */
export function totalDays() {
  return Math.max(1, diffDays(period.start, period.end));
}

/** Pořadové číslo dne (1 = den odjezdu). */
export function dayNumber(iso: string) {
  return diffDays(period.start, iso) + 1;
}

/** Index otázky dne 0–179. */
export function questionIndexFor(iso: string) {
  const n = diffDays(period.start, iso);
  return ((n % 180) + 180) % 180;
}

export function formatCzDate(iso: string, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("cs-CZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    ...opts,
  }).format(new Date(toUTC(iso)));
}

export function formatCzDateTime(ts: string) {
  return new Intl.DateTimeFormat("cs-CZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIMEZONE,
  }).format(new Date(ts));
}

/** České skloňování: plural(5, "den", "dny", "dní") */
export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n);
  if (a === 1) return one;
  if (a >= 2 && a <= 4) return few;
  return many;
}

export function greeting(date = new Date()) {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TIMEZONE }).format(date),
  );
  if (h < 5) return "Dobrou noc";
  if (h < 10) return "Dobré ráno";
  if (h < 18) return "Krásný den";
  return "Dobrý večer";
}
