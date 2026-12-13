import { TIMEZONE } from "./config";

/** "před 5 min", "včera v 18:30", "12. 3. v 9:05" */
export function relativeTime(ts: string, now = new Date()) {
  const d = new Date(ts);
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return "právě teď";
  if (diff < 3600) return `před ${Math.floor(diff / 60)} min`;
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("cs-CZ", { timeZone: TIMEZONE, ...o }).format(d);
  const dayKey = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(x);
  const time = fmt({ hour: "numeric", minute: "2-digit" });
  if (dayKey(d) === dayKey(now)) return `dnes v ${time}`;
  const y = new Date(now.getTime() - 86_400_000);
  if (dayKey(d) === dayKey(y)) return `včera v ${time}`;
  return `${fmt({ day: "numeric", month: "numeric" })} v ${time}`;
}

export function clockTime(ts: string) {
  return new Intl.DateTimeFormat("cs-CZ", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(ts));
}

export function dayKey(ts: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(ts));
}
