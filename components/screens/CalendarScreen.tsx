"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarPlus, ChevronLeft, ChevronRight, Clock3, Pencil, Phone, Plane, Plus, Sparkles, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { addDays, endDate, formatCzDate, startDate, todayISO } from "@/lib/dates";
import { dayKey, clockTime } from "@/lib/time";
import { useRealtime } from "@/lib/useRealtime";
import { notifyPartner } from "@/lib/push";
import { coversDay, eventTime, kindOptions, kindView, lastDay, rangeLabel, sortEvents, useEvents } from "@/lib/events";
import type { CalEvent, EventKind } from "@/lib/types";
import { useCouple } from "@/components/CoupleProvider";
import { Confirm, ErrorText, Sheet, Spinner, errorMessage } from "@/components/ui";

const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

type Call = { id: string; at: string; note: string | null };

function monthOf(iso: string) {
  return iso.slice(0, 7);
}
function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
function monthTitle(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const s = new Intl.DateTimeFormat("cs-CZ", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** Dny v mřížce měsíce (pondělí až neděle, včetně okrajů sousedních měsíců). */
function gridDays(ym: string) {
  const first = `${ym}-01`;
  const dow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -dow);
  const days: string[] = [];
  for (let i = 0; i < 42; i++) days.push(addDays(start, i));
  // poslední řádek vynechat, pokud je celý z dalšího měsíce
  return days.slice(35).every((d) => monthOf(d) !== ym) ? days.slice(0, 35) : days;
}

export function CalendarScreen() {
  const { me, partner } = useCouple();
  const today = todayISO();
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const { events, reload } = useEvents();
  const [calls, setCalls] = useState<Call[]>([]);
  const [editing, setEditing] = useState<CalEvent | "new" | null>(null);
  const [deleting, setDeleting] = useState<CalEvent | null>(null);

  const loadCalls = useCallback(async () => {
    const { data } = await getSupabase().from("calls").select("id,at,note").gte("at", new Date(Date.now() - 86_400_000 * 60).toISOString()).order("at");
    setCalls((data as Call[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCalls();
  }, [loadCalls]);
  useRealtime("cal-calls", ["calls"], loadCalls);

  const days = useMemo(() => gridDays(month), [month]);
  const start = startDate();
  const end = endDate();

  const dayInfo = (d: string) => {
    const evs = (events ?? []).filter((e) => coversDay(e, d));
    const hasCall = calls.some((c) => dayKey(c.at) === d);
    return { evs, hasCall };
  };

  const selEvents = (events ?? []).filter((e) => coversDay(e, selected));
  const selCalls = calls.filter((c) => dayKey(c.at) === selected);
  const upcoming = (events ?? []).filter((e) => lastDay(e) >= today).sort(sortEvents).slice(0, 6);

  const remove = async (e: CalEvent) => {
    await getSupabase().from("events").delete().eq("id", e.id);
    setDeleting(null);
    void reload();
  };

  return (
    <div className="space-y-4">
      <section className="card px-3">
        <div className="mb-3 flex items-center justify-between px-1">
          <button aria-label="Předchozí měsíc" className="rounded-full bg-sand p-2 text-muted" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft size={18} />
          </button>
          <button
            className="font-serif text-lg font-semibold"
            onClick={() => {
              setMonth(monthOf(today));
              setSelected(today);
            }}
          >
            {monthTitle(month)}
          </button>
          <button aria-label="Další měsíc" className="rounded-full bg-sand p-2 text-muted" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted">
          {WEEKDAYS.map((w) => (
            <span key={w} className="pb-1">
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {days.map((d) => {
            const { evs, hasCall } = dayInfo(d);
            const inMonth = monthOf(d) === month;
            const isSel = d === selected;
            const isToday = d === today;
            const isMeet = d === end;
            const isStart = d === start;
            const colors = [...new Set(evs.map((e) => kindView(e, me, partner).color))].slice(0, 3);
            return (
              <button
                key={d}
                onClick={() => setSelected(d)}
                className={`relative mx-auto flex h-12 w-full max-w-12 flex-col items-center justify-start rounded-2xl pt-1.5 text-sm transition ${
                  isSel ? "bg-rose text-on-accent" : isMeet ? "bg-honey/25" : ""
                } ${inMonth ? "" : "opacity-35"}`}
                aria-label={formatCzDate(d)}
              >
                <span className={`grid h-6 w-6 place-items-center rounded-full leading-none ${isToday && !isSel ? "ring-2 ring-rose" : ""} ${isMeet || isStart ? "font-bold" : ""}`}>
                  {Number(d.slice(8))}
                </span>
                <span className="mt-1 flex h-1.5 items-center gap-0.5">
                  {colors.map((c) => (
                    <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? "currentColor" : c }} />
                  ))}
                  {hasCall && <Phone size={8} className={isSel ? "" : "text-rose"} strokeWidth={3} />}
                </span>
                {(isMeet || isStart) && (
                  <span className="absolute -top-1 right-0.5">
                    {isMeet ? <Sparkles size={12} className="text-honey" /> : <Plane size={11} className="text-muted" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[11px] text-muted">
          <Legend color="var(--color-rose)" label="Spolu" />
          <Legend color="var(--color-honey)" label="Ty" />
          <Legend color="var(--color-sage)" label={partner.display_name} />
          <Legend color="#d0584a" label="Důležité" />
          <span className="flex items-center gap-1">
            <Phone size={10} className="text-rose" /> hovor
          </span>
        </div>
      </section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold first-letter:uppercase">{formatCzDate(selected)}</h2>
          <button className="btn-soft shrink-0 px-3 py-2 text-sm" onClick={() => setEditing("new")}>
            <Plus size={16} /> Přidat
          </button>
        </div>
        {selected === end && <Special icon={<Sparkles size={16} className="text-honey" />} text="Setkání! Tohle je ten den." />}
        {selected === start && <Special icon={<Plane size={16} className="text-muted" />} text="Odjezd" />}
        {selEvents.length === 0 && selCalls.length === 0 && selected !== end && selected !== start && (
          <p className="text-sm text-muted">Na tenhle den zatím nic nemáte.</p>
        )}
        <ul className="space-y-2">
          {selCalls.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-rose-soft/50 px-3 py-2.5">
              <Phone size={16} className="shrink-0 text-rose" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Hovor v {clockTime(c.at)}</p>
                {c.note && <p className="truncate text-sm text-muted">{c.note}</p>}
              </div>
            </li>
          ))}
          <AnimatePresence initial={false}>
            {selEvents.map((e) => (
              <motion.li key={e.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <EventRow e={e} onEdit={() => setEditing(e)} onDelete={() => setDeleting(e)} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>

      <section className="card">
        <h2 className="section-title">
          <CalendarPlus size={20} className="text-rose" /> Co vás čeká
        </h2>
        {events === null ? (
          <div className="h-16 animate-pulse rounded-2xl bg-sand" />
        ) : upcoming.length === 0 ? (
          <p className="text-sm text-muted">Zatím nic naplánovaného. Klepni na den v kalendáři a přidej první plán.</p>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((e) => (
              <li key={e.id}>
                <button
                  className="w-full text-left"
                  onClick={() => {
                    setSelected(e.day < today ? today : e.day);
                    setMonth(monthOf(e.day < today ? today : e.day));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <EventRow e={e} showDate />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <EventSheet
        open={editing !== null}
        event={editing === "new" ? null : editing}
        defaultDay={selected}
        onClose={() => setEditing(null)}
        onSaved={(day) => {
          setEditing(null);
          setSelected(day);
          setMonth(monthOf(day));
          void reload();
        }}
      />
      <Confirm
        open={deleting !== null}
        title="Smazat z kalendáře?"
        text={deleting?.title}
        confirmLabel="Smazat"
        cancelLabel="Nechat"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} /> {label}
    </span>
  );
}

function Special({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <p className="mb-2 flex items-center gap-2 rounded-2xl bg-honey/15 px-3 py-2.5 text-sm font-semibold">
      {icon} {text}
    </p>
  );
}

function EventRow({ e, showDate, onEdit, onDelete }: { e: CalEvent; showDate?: boolean; onEdit?: () => void; onDelete?: () => void }) {
  const { me, partner } = useCouple();
  const k = kindView(e, me, partner);
  const time = eventTime(e);
  const range = rangeLabel(e);
  const author = e.created_by === me.id ? "ty" : partner.display_name;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-cream px-3 py-2.5">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${k.color} 18%, transparent)`, color: k.color }}>
        <k.Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{e.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {showDate && <span className="first-letter:uppercase">{formatCzDate(e.day, { weekday: "short", day: "numeric", month: "numeric" })}</span>}
          {time && (
            <span className="flex items-center gap-0.5">
              <Clock3 size={11} /> {time}
            </span>
          )}
          {range && <span>{range}, do {formatCzDate(lastDay(e), { day: "numeric", month: "numeric" })}</span>}
          <span>{k.label}</span>
          {!showDate && <span>· přidal(a) {author}</span>}
        </p>
        {e.note && <p className="mt-1 whitespace-pre-wrap text-sm">{e.note}</p>}
      </div>
      {onEdit && (
        <div className="flex shrink-0 gap-0.5">
          <button aria-label="Upravit" className="p-1.5 text-muted" onClick={onEdit}>
            <Pencil size={15} />
          </button>
          <button aria-label="Smazat" className="p-1.5 text-muted" onClick={onDelete}>
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function EventSheet({
  open,
  event,
  defaultDay,
  onClose,
  onSaved,
}: {
  open: boolean;
  event: CalEvent | null;
  defaultDay: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}) {
  const { me, partner } = useCouple();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<EventKind>("together");
  const [day, setDay] = useState(defaultDay);
  const [multi, setMulti] = useState(false);
  const [endDay, setEndDay] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setTitle(event?.title ?? "");
    // u cizí události převést "já"/"ty" na pohled toho, kdo upravuje
    const k = event?.kind ?? "together";
    setKind(event && event.created_by !== me.id && (k === "me" || k === "partner") ? (k === "me" ? "partner" : "me") : k);
    setDay(event?.day ?? defaultDay);
    setMulti(!!event?.end_day && event.end_day > event.day);
    setEndDay(event?.end_day ?? "");
    setTime(event?.time?.slice(0, 5) ?? "");
    setNote(event?.note ?? "");
    setError("");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, event, defaultDay, me.id]);

  const save = async () => {
    const t = title.trim();
    if (!t) return setError("Napiš, co plánujete.");
    if (!day) return setError("Vyber den.");
    if (multi && endDay && endDay < day) return setError("Konec nemůže být před začátkem.");
    setBusy(true);
    setError("");
    const row = {
      title: t.slice(0, 120),
      note: note.trim() ? note.trim().slice(0, 500) : null,
      day,
      end_day: multi && endDay && endDay > day ? endDay : null,
      time: time || null,
      kind,
    };
    const sb = getSupabase();
    // při úpravě cizí události uložit "já"/"ty" z pohledu autora
    const stored = event && event.created_by !== me.id && (kind === "me" || kind === "partner") ? { ...row, kind: kind === "me" ? "partner" : "me" } : row;
    const { error } = event
      ? await sb.from("events").update(stored).eq("id", event.id)
      : await sb.from("events").insert({ ...row, created_by: me.id });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    const when = formatCzDate(day, { weekday: "short", day: "numeric", month: "numeric" }) + (time ? ` v ${time.replace(/^0/, "")}` : "");
    void notifyPartner(event ? `${me.display_name} upravil(a) plán` : `${me.display_name}: nový plán v kalendáři`, `${t} · ${when}`, "/kalendar", "event");
    onSaved(day);
  };

  return (
    <Sheet open={open} onClose={onClose} title={event ? "Upravit plán" : "Nový plán"}>
      <div className="space-y-3">
        <input className="field" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Co a kde" aria-label="Název" />
        <div>
          <p className="label">Týká se</p>
          <div className="flex flex-wrap gap-1.5">
            {kindOptions(partner).map((o) => (
              <button key={o.value} type="button" className={`chip ${kind === o.value ? "chip-on" : ""}`} onClick={() => setKind(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
          <label className="block min-w-0">
            <span className="label">{multi ? "Od" : "Den"}</span>
            <input type="date" className="field" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          {multi ? (
            <label className="block min-w-0">
              <span className="label">Do</span>
              <input type="date" className="field" value={endDay} min={day} onChange={(e) => setEndDay(e.target.value)} />
            </label>
          ) : (
            <label className="block min-w-0">
              <span className="label">Čas (nepovinný)</span>
              <input type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--color-rose)]"
            checked={multi}
            onChange={(e) => {
              setMulti(e.target.checked);
              if (e.target.checked) {
                setTime("");
                if (!endDay || endDay < day) setEndDay(addDays(day, 1));
              }
            }}
          />
          Víc dní (dovolená, výlet, návštěva…)
        </label>
        <textarea className="field min-h-20" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Poznámka (nepovinná)" aria-label="Poznámka" />
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full" onClick={save} disabled={busy}>
          {busy ? <Spinner /> : "Uložit"}
        </button>
      </div>
    </Sheet>
  );
}
