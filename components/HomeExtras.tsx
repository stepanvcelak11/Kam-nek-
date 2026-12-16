"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CalendarPlus, ChevronRight, Clock3, Flame, History, Moon, Phone, Sun, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { addDays, formatCzDate, plural, todayISO } from "@/lib/dates";
import type { DailyPhoto, Profile } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { notifyPartner } from "@/lib/push";
import { g } from "@/lib/grammar";
import { useCouple } from "./CoupleProvider";
import Link from "next/link";
import { eventTime, kindView, lastDay, sortEvents, useEvents } from "@/lib/events";
import { ErrorText, PrivateImage, Sheet, Spinner, errorMessage } from "./ui";

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function timeIn(tz: string | null | undefined, d: Date) {
  try {
    return new Intl.DateTimeFormat("cs-CZ", { timeZone: tz ?? undefined, hour: "numeric", minute: "2-digit" }).format(d);
  } catch {
    return new Intl.DateTimeFormat("cs-CZ", { hour: "numeric", minute: "2-digit" }).format(d);
  }
}
function hourIn(tz: string | null | undefined, d: Date) {
  try {
    return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz ?? undefined, hour: "numeric", hour12: false }).format(d));
  } catch {
    return d.getHours();
  }
}

/** Kolik je hodin u tebe a u druhého. */
export function ClockCard() {
  const { me, partner } = useCouple();
  const now = useNow();
  const row = (p: Profile, label: string) => {
    const h = hourIn(p.timezone, now);
    const night = h < 6 || h >= 22;
    return (
      <div className="flex flex-1 items-center gap-2.5">
        <span className={`grid h-10 w-10 place-items-center rounded-full ${night ? "bg-[#2f3352] text-[#c9cdf5]" : "bg-honey/20 text-honey"}`}>
          {night ? <Moon size={18} /> : <Sun size={18} />}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-muted">{label}</p>
          <p className="font-serif text-2xl font-semibold leading-none">{timeIn(p.timezone, now)}</p>
        </div>
      </div>
    );
  };
  return (
    <section className="card flex gap-3">
      {row(partner, `U ${g(partner, "něj", "ní")} (${partner.display_name})`)}
      <div className="w-px bg-line" />
      {row(me, "U tebe")}
    </section>
  );
}

type Call = { id: string; at: string; note: string | null; created_by: string };

function until(at: string, now: Date) {
  const ms = new Date(at).getTime() - now.getTime();
  if (ms <= 0) return "právě teď";
  const m = Math.round(ms / 60_000);
  if (m < 60) return `za ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `za ${h} h ${m % 60} min`;
  const d = Math.floor(h / 24);
  return `za ${d} ${plural(d, "den", "dny", "dní")}`;
}

/** Plánovač hovorů s odpočtem. */
export function CallsCard() {
  const { me, partner } = useCouple();
  const now = useNow();
  const [calls, setCalls] = useState<Call[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 60 * 60_000).toISOString();
    const { data } = await getSupabase().from("calls").select("*").gte("at", since).order("at").limit(10);
    setCalls((data as Call[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("calls", ["calls"], load);

  const next = calls[0];
  const fmt = (at: string, tz?: string | null) =>
    new Intl.DateTimeFormat("cs-CZ", { timeZone: tz ?? undefined, weekday: "short", day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
  const differentTz = partner.timezone && me.timezone && partner.timezone !== me.timezone;

  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <Phone size={20} className="text-rose" /> Další hovor
        </h2>
        <button className="btn-soft px-3 py-2 text-sm" onClick={() => setOpen(true)}>
          <CalendarPlus size={15} /> Naplánovat
        </button>
      </div>
      {next ? (
        <div className="rounded-2xl bg-rose-soft/60 p-3">
          <p className="font-serif text-2xl font-semibold text-rose">{until(next.at, now)}</p>
          <p className="text-sm">
            {fmt(next.at)}
            {differentTz && <span className="text-muted"> · u {g(partner, "něj", "ní")} {fmt(next.at, partner.timezone)}</span>}
          </p>
          {next.note && <p className="mt-1 text-sm text-muted">{next.note}</p>}
        </div>
      ) : (
        <p className="text-sm text-muted">Zatím žádný naplánovaný hovor.</p>
      )}
      {calls.length > 1 && (
        <ul className="mt-2 space-y-1">
          {calls.slice(1).map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <Clock3 size={14} className="text-muted" />
              <span className="flex-1">
                {fmt(c.at)}
                {c.note ? ` · ${c.note}` : ""}
              </span>
              <button aria-label="Smazat" className="p-1 text-muted" onClick={async () => { await getSupabase().from("calls").delete().eq("id", c.id); void load(); }}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <button className="btn-ghost mt-1 w-full text-xs" onClick={async () => { await getSupabase().from("calls").delete().eq("id", next.id); void load(); }}>
          Zrušit nejbližší hovor
        </button>
      )}
      <PlanCall open={open} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); void load(); }} meId={me.id} meName={me.display_name} />
    </section>
  );
}

function PlanCall({ open, onClose, onSaved, meId, meName }: { open: boolean; onClose: () => void; onSaved: () => void; meId: string; meName: string }) {
  const [at, setAt] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const presets = (() => {
    const d = new Date();
    const mk = (days: number, h: number) => {
      const x = new Date(d);
      x.setDate(x.getDate() + days);
      x.setHours(h, 0, 0, 0);
      return x;
    };
    return [
      { label: "Dnes 20:00", d: mk(0, 20) },
      { label: "Dnes 21:30", d: new Date(mk(0, 21).getTime() + 30 * 60_000) },
      { label: "Zítra 20:00", d: mk(1, 20) },
    ].filter((p) => p.d > d);
  })();
  const local = (x: Date) => {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
  };

  const save = async () => {
    if (!at) return setError("Vyber čas.");
    setBusy(true);
    setError("");
    const when = new Date(at);
    const { error } = await getSupabase().from("calls").insert({ at: when.toISOString(), note: note.trim() || null, created_by: meId });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    void notifyPartner(`${meName}: naplánovaný hovor`, new Intl.DateTimeFormat("cs-CZ", { weekday: "long", hour: "numeric", minute: "2-digit" }).format(when) + (note.trim() ? ` · ${note.trim()}` : ""), "/", "call");
    setAt("");
    setNote("");
    onSaved();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Naplánovat hovor">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button key={p.label} type="button" className={`chip ${at === local(p.d) ? "chip-on" : ""}`} onClick={() => setAt(local(p.d))}>
              {p.label}
            </button>
          ))}
        </div>
        <input type="datetime-local" className="field" value={at} min={local(new Date())} onChange={(e) => setAt(e.target.value)} aria-label="Kdy" />
        <input className="field" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Poznámka" placeholder="Poznámka (nepovinná)" />
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full" onClick={save} disabled={busy}>
          {busy ? <Spinner /> : "Uložit"}
        </button>
      </div>
    </Sheet>
  );
}

/** Vzpomínka: fotky z doby před měsícem (nebo týdnem). */
export function MemoryCard() {
  const { me, partner } = useCouple();
  const [mem, setMem] = useState<{ label: string; day: string; photos: DailyPhoto[] } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const today = todayISO();
      for (const [n, label] of [[30, "Před měsícem"], [7, "Před týdnem"]] as const) {
        const day = addDays(today, -n);
        const { data } = await getSupabase().from("daily_photos").select("*").eq("day", day);
        if (data && data.length) {
          if (alive) setMem({ label, day, photos: data as DailyPhoto[] });
          return;
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!mem) return null;
  const ordered = [mem.photos.find((p) => p.user_id === partner.id), mem.photos.find((p) => p.user_id === me.id)].filter(Boolean) as DailyPhoto[];
  return (
    <section className="card">
      <h2 className="section-title">
        <History size={20} className="text-honey" /> {mem.label}
      </h2>
      <p className="-mt-2 mb-3 text-sm text-muted first-letter:uppercase">{formatCzDate(mem.day)}</p>
      <div className="grid grid-cols-2 gap-2">
        {ordered.map((p) => (
          <figure key={p.id}>
            <PrivateImage bucket="daily-photos" path={p.photo_path} alt="Vzpomínka" className="aspect-square w-full rounded-2xl object-cover" />
            {p.caption && <figcaption className="mt-1 line-clamp-2 text-xs text-muted">{p.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Série dní, kdy oba poslali fotku. */
export function StreakCard() {
  const { me, partner } = useCouple();
  const [stat, setStat] = useState<{ streak: number; best: number; both: number } | null>(null);

  const load = useCallback(async () => {
    const { data } = await getSupabase().from("daily_photos").select("day,user_id").order("day", { ascending: false }).limit(800);
    const byDay = new Map<string, Set<string>>();
    for (const r of (data as { day: string; user_id: string }[]) ?? []) {
      if (!byDay.has(r.day)) byDay.set(r.day, new Set());
      byDay.get(r.day)!.add(r.user_id);
    }
    const full = (d: string) => byDay.get(d)?.has(me.id) && byDay.get(d)?.has(partner.id);
    const today = todayISO();
    // dnešek se počítá, jen když je hotový; jinak série běží od včerejška
    let d = full(today) ? today : addDays(today, -1);
    let streak = 0;
    while (full(d)) {
      streak++;
      d = addDays(d, -1);
    }
    const days = [...byDay.keys()].filter(full).sort();
    let best = 0;
    let run = 0;
    let prev = "";
    for (const x of days) {
      run = prev && addDays(prev, 1) === x ? run + 1 : 1;
      best = Math.max(best, run);
      prev = x;
    }
    setStat({ streak, best, both: days.length });
  }, [me.id, partner.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("streak", ["daily_photos"], load);

  if (!stat) return null;
  return (
    <section className="card flex items-center gap-3">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${stat.streak ? "bg-honey/20 text-honey" : "bg-sand text-muted"}`}>
        <Flame size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-serif text-lg font-semibold leading-tight">
          {stat.streak ? `${stat.streak} ${plural(stat.streak, "den", "dny", "dní")} v řadě` : "Začněte sérii"}
        </p>
        <p className="text-xs text-muted">
          {stat.streak ? "Oba jste poslali fotku dne." : "Pošlete si dnes oba fotku dne."}
          {stat.best > 1 ? ` Rekord ${stat.best}.` : ""}
          {stat.both ? ` Společných dní ${stat.both}.` : ""}
        </p>
      </div>
    </section>
  );
}

/** Nejbližší plány ze společného kalendáře. */
export function PlansCard() {
  const { me, partner } = useCouple();
  const { events } = useEvents();
  const today = todayISO();
  const next = (events ?? []).filter((e) => lastDay(e) >= today).sort(sortEvents).slice(0, 3);
  return (
    <Link href="/kalendar" className="card block">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <CalendarDays size={20} className="text-rose" /> Plány
        </h2>
        <ChevronRight size={18} className="text-muted" />
      </div>
      {events === null ? (
        <div className="h-10 animate-pulse rounded-2xl bg-sand" />
      ) : next.length === 0 ? (
        <p className="text-sm text-muted">Kalendář je zatím prázdný. Klepni a naplánujte si něco.</p>
      ) : (
        <ul className="space-y-1.5">
          {next.map((e) => {
            const k = kindView(e, me, partner);
            const t = eventTime(e);
            return (
              <li key={e.id} className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: k.color }} />
                <span className="w-16 shrink-0 text-xs font-semibold text-muted first-letter:uppercase">
                  {e.day <= today ? "Dnes" : formatCzDate(e.day, { weekday: "short", day: "numeric", month: "numeric" })}
                </span>
                <span className="min-w-0 flex-1 truncate">{e.title}</span>
                {t && <span className="shrink-0 text-xs text-muted">{t}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Link>
  );
}
