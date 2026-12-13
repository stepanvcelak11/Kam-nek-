"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Clock, ImagePlus, LifeBuoy, Lock, Mail, MailOpen, Mic, Plus, Send, Trash2, Type } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { compressImage, signedUrl, uploadFile } from "@/lib/media";
import { MOOD_LABELS } from "@/lib/config";
import { addDays, diffDays, formatCzDateTime, plural, todayISO, endDate, startDate, totalDays } from "@/lib/dates";
import type { Capsule, Envelope } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { Confirm, ErrorText, PrivateImage, Sheet, Spinner, errorMessage } from "./ui";
import { VoiceRecorder, type Recording } from "./VoiceRecorder";
import { g } from "@/lib/grammar";
import { notifyPartner } from "@/lib/push";

export function Capsules() {
  const { me, partner } = useCouple();
  const [tab, setTab] = useState<"in" | "out">("in");
  const [received, setReceived] = useState<Envelope[]>([]);
  const [sent, setSent] = useState<Capsule[]>([]);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<Capsule | null>(null);
  const [confirm, setConfirm] = useState<Envelope | null>(null);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [{ data: env }, { data: own }] = await Promise.all([
      sb.rpc("capsule_envelopes"),
      sb.from("capsules").select("*").eq("author_id", me.id).order("created_at", { ascending: false }),
    ]);
    setReceived((env as Envelope[]) ?? []);
    setSent((own as Capsule[]) ?? []);
  }, [me.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const t = setInterval(() => tick((n) => n + 1), 60_000); // přepočet odpočtů
    return () => clearInterval(t);
  }, [load]);
  useRealtime("capsules", ["capsules"], load);

  const openEnvelope = async (e: Envelope) => {
    const sb = getSupabase();
    if (e.lock_type === "time" && !e.is_unlocked && new Date(e.unlock_at!) > new Date()) return;
    if (!e.opened_at) await sb.rpc("open_capsule", { p_id: e.id });
    const { data } = await sb.from("capsules").select("*").eq("id", e.id).maybeSingle();
    if (data) setViewing(data as Capsule);
    void load();
  };

  const onEnvelopeClick = (e: Envelope) => {
    if (e.lock_type === "mood" && !e.opened_at) setConfirm(e);
    else void openEnvelope(e);
  };

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <Mail size={20} className="text-rose" /> Časové kapsle
        </h2>
        <button className="btn-primary px-3 py-2 text-sm" onClick={() => setCreating(true)}>
          <Plus size={16} /> Nová
        </button>
      </div>

      <div className="mb-3 flex rounded-2xl bg-sand p-1 text-sm font-semibold">
        {(["in", "out"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`relative flex-1 rounded-xl py-2 ${tab === t ? "text-ink" : "text-muted"}`}>
            {tab === t && <motion.span layoutId="capsule-tab" className="absolute inset-0 rounded-xl bg-paper shadow-sm" />}
            <span className="relative">{t === "in" ? `Pro mě (${received.length})` : `Ode mě (${sent.length})`}</span>
          </button>
        ))}
      </div>

      {tab === "in" ? (
        received.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">{partner.display_name} ti zatím žádnou kapsli {g(partner, "neposlal", "neposlala")}.</p>
        ) : (
          <ul className="space-y-2.5">
            {received.map((e) => (
              <EnvelopeRow key={e.id} e={e} from={partner.display_name} onClick={() => onEnvelopeClick(e)} />
            ))}
          </ul>
        )
      ) : sent.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">Zatím jsi nic {g(me, "neposlal", "neposlala")}. Napiš první vzkaz do budoucnosti.</p>
      ) : (
        <ul className="space-y-2.5">
          {sent.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-cream p-3">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setViewing(c)}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-rose">
                  {c.opened_at ? <MailOpen size={20} /> : <Mail size={20} />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {c.opened_at
                      ? `Otevřeno ${formatCzDateTime(c.opened_at)}`
                      : c.lock_type === "time"
                        ? `Odemkne se ${formatCzDateTime(c.unlock_at!)}`
                        : c.mood_label}
                  </span>
                </span>
              </button>
              <button
                aria-label="Smazat kapsli"
                className="p-2 text-muted"
                onClick={async () => {
                  if (!confirm_("Opravdu smazat tuhle kapsli?")) return;
                  await getSupabase().from("capsules").delete().eq("id", c.id);
                  void load();
                }}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <CreateCapsule open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); setTab("out"); void load(); }} />
      <ViewCapsule capsule={viewing} onClose={() => setViewing(null)} />
      <Confirm
        open={!!confirm}
        title="Opravdu nastala tahle chvíle?"
        text={`„${confirm?.mood_label ?? ""}“ – obálka se tím otevře.`}
        confirmLabel="Otevřít obálku"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const e = confirm!;
          setConfirm(null);
          void openEnvelope(e);
        }}
      />
    </section>
  );
}

function confirm_(msg: string) {
  return typeof window !== "undefined" && window.confirm(msg);
}

function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (d > 0) return `za ${d} ${plural(d, "den", "dny", "dní")} a ${h} h`;
  if (h > 0) return `za ${h} h ${m} min`;
  return `za ${m} min`;
}

function EnvelopeRow({ e, from, onClick }: { e: Envelope; from: string; onClick: () => void }) {
  const left = e.lock_type === "time" ? timeLeft(e.unlock_at!) : null;
  const locked = e.lock_type === "time" ? !!left : false;
  const isNew = !e.opened_at && !locked;
  return (
    <motion.li whileTap={locked ? { x: [0, -4, 4, -4, 0] } : { scale: 0.98 }}>
      <button
        onClick={onClick}
        className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border p-3 text-left ${
          e.lock_type === "mood" ? "border-honey/40 bg-honey/10" : "border-line bg-cream"
        }`}
      >
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-xl ${locked ? "bg-sand" : "bg-rose-soft"}`}>
          {e.opened_at ? <MailOpen size={20} className="text-rose" /> : locked ? <Lock size={20} className="text-muted" /> : e.lock_type === "mood" ? <LifeBuoy size={20} className="text-honey" /> : <Mail size={20} className="text-rose" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{e.lock_type === "mood" ? e.mood_label : e.title}</span>
          <span className="block text-xs text-muted">
            Posílá {from}
            {e.lock_type === "mood" ? " · Nouzová obálka" : ""}
            {e.lock_type === "time" && (locked ? ` · odemkne se ${left}` : ` · ${formatCzDateTime(e.unlock_at!)}`)}
          </span>
          <span className="mt-1 flex gap-1.5 text-muted">
            {e.has_text && <Type size={13} />}
            {e.has_photo && <ImagePlus size={13} />}
            {e.has_voice && <Mic size={13} />}
          </span>
        </span>
        {isNew && <span className="rounded-full bg-rose px-2 py-0.5 text-[11px] font-bold text-on-accent">{e.lock_type === "mood" ? "Otevřít" : "Nová!"}</span>}
      </button>
    </motion.li>
  );
}

function ViewCapsule({ capsule, onClose }: { capsule: Capsule | null; onClose: () => void }) {
  const [voice, setVoice] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVoice(null);
    if (capsule?.voice_path) void signedUrl("voice-capsules", capsule.voice_path).then((u) => alive && setVoice(u));
    return () => {
      alive = false;
    };
  }, [capsule]);

  return (
    <Sheet open={!!capsule} onClose={onClose} title={capsule?.title}>
      {capsule && (
        <motion.div initial={{ y: 30, opacity: 0, rotate: -1 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 0.15 }} className="space-y-4">
          {capsule.mood_label && <p className="rounded-xl bg-honey/15 px-3 py-2 text-sm font-semibold">{capsule.mood_label}</p>}
          {capsule.photo_path && <PrivateImage bucket="voice-capsules" path={capsule.photo_path} alt="Fotka v kapsli" className="w-full rounded-2xl object-cover" />}
          {capsule.body && <p className="whitespace-pre-line font-serif text-lg leading-relaxed">{capsule.body}</p>}
          {capsule.voice_path && (voice ? <audio src={voice} controls className="w-full" /> : <div className="h-12 animate-pulse rounded-2xl bg-sand" />)}
          <p className="text-xs text-muted">Napsáno {formatCzDateTime(capsule.created_at)}</p>
        </motion.div>
      )}
    </Sheet>
  );
}

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CreateCapsule({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { me, partner } = useCouple();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [voice, setVoice] = useState<Recording | null>(null);
  const [lock, setLock] = useState<"time" | "mood">("time");
  const [unlockAt, setUnlockAt] = useState("");
  const [mood, setMood] = useState(MOOD_LABELS[0]);
  const [customMood, setCustomMood] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);

  const presets = [
    { label: "Za týden", date: addDays(todayISO(), 7) },
    { label: "V půlce", date: addDays(startDate(), Math.floor(totalDays() / 2)) },
    { label: "Týden před setkáním", date: addDays(endDate(), -7) },
    { label: "Den setkání", date: endDate() },
  ].filter((p) => diffDays(todayISO(), p.date) > 0);

  const reset = () => {
    setTitle("");
    setBody("");
    setPhoto(null);
    setVoice(null);
    setLock("time");
    setUnlockAt("");
    setCustomMood("");
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!body.trim() && !photo && !voice) return setError("Přidej text, fotku nebo hlasovou zprávu.");
    if (lock === "time" && !unlockAt) return setError("Vyber, kdy se kapsle odemkne.");
    if (lock === "time" && new Date(unlockAt) <= new Date()) return setError("Datum odemčení musí být v budoucnu.");
    const moodLabel = customMood.trim() || mood;
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      let photo_path: string | null = null;
      let voice_path: string | null = null;
      if (photo) {
        const small = await compressImage(photo, 0.6, 2000);
        photo_path = await uploadFile("voice-capsules", `${me.id}/${id}/photo.jpg`, small, "image/jpeg");
      }
      if (voice) {
        voice_path = await uploadFile("voice-capsules", `${me.id}/${id}/voice.${voice.ext}`, voice.blob, voice.mime);
      }
      const { error } = await getSupabase()
        .from("capsules")
        .insert({
          id,
          author_id: me.id,
          recipient_id: partner.id,
          title: title.trim() || (lock === "mood" ? "Nouzová obálka" : "Vzkaz do budoucnosti"),
          body: body.trim() || null,
          photo_path,
          voice_path,
          lock_type: lock,
          unlock_at: lock === "time" ? new Date(unlockAt).toISOString() : null,
          mood_label: lock === "mood" ? moodLabel : null,
        });
      if (error) throw error;
      void notifyPartner(`Nová kapsle od ${me.display_name}`, lock === "mood" ? `Nouzová obálka: ${moodLabel}` : "Zatím je zamčená. Kdy se otevře, uvidíš v Kapslích.", "/kapsle", "capsule");
      reset();
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Nová kapsle">
      <form onSubmit={submit} className="space-y-4">
        <p className="-mt-2 text-sm text-muted">Příjemce: {partner.display_name}</p>
        <div className="flex rounded-2xl bg-sand p-1 text-sm font-semibold">
          <button type="button" onClick={() => setLock("time")} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 ${lock === "time" ? "bg-paper shadow-sm" : "text-muted"}`}>
            <Clock size={16} /> Časový zámek
          </button>
          <button type="button" onClick={() => setLock("mood")} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 ${lock === "mood" ? "bg-paper shadow-sm" : "text-muted"}`}>
            <LifeBuoy size={16} /> Nouzová obálka
          </button>
        </div>

        {lock === "time" ? (
          <div>
            <label className="label">Odemknout</label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  type="button"
                  key={p.label}
                  className={`chip ${unlockAt.startsWith(p.date) ? "chip-on" : ""}`}
                  onClick={() => setUnlockAt(`${p.date}T08:00`)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input type="datetime-local" className="field" min={toLocalInput(new Date())} value={unlockAt} onChange={(e) => setUnlockAt(e.target.value)} />
          </div>
        ) : (
          <div>
            <label className="label">Štítek obálky</label>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_LABELS.map((m) => (
                <button type="button" key={m} className={`chip text-left ${mood === m && !customMood ? "chip-on" : ""}`} onClick={() => { setMood(m); setCustomMood(""); }}>
                  {m}
                </button>
              ))}
            </div>
            <input className="field mt-2" placeholder="Vlastní štítek" maxLength={120} value={customMood} onChange={(e) => setCustomMood(e.target.value)} />
          </div>
        )}

        <div>
          <label className="label">Název (nepovinný)</label>
          <input className="field" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label">Vzkaz</label>
          <textarea className="field resize-none" rows={5} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>

        <div>
          <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          <button type="button" onClick={() => photoInput.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-cream p-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-rose-soft text-rose">
              <ImagePlus size={20} />
            </span>
            <span className="truncate font-semibold">{photo ? photo.name : "Přidat fotku"}</span>
            {photo && (
              <span role="button" tabIndex={0} className="ml-auto p-1 text-muted" onClick={(e) => { e.stopPropagation(); setPhoto(null); }}>
                <Trash2 size={18} />
              </span>
            )}
          </button>
        </div>
        <VoiceRecorder value={voice} onChange={setVoice} />

        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full py-3.5" disabled={busy}>
          {busy ? <Spinner /> : (
            <>
              <Send size={16} /> Zapečetit a poslat
            </>
          )}
        </button>
      </form>
    </Sheet>
  );
}
