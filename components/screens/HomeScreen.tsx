"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Camera, ImageOff, MessageCircle, Pencil, Quote, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { compressImage, randomId, uploadFile } from "@/lib/media";
import { diffDays, endDate, startDate, todayISO, totalDays } from "@/lib/dates";
import { relativeTime } from "@/lib/time";
import { g } from "@/lib/grammar";
import type { Board, DailyPhoto, Profile } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "@/components/CoupleProvider";
import { ErrorText, PrivateImage, Sheet, Spinner, errorMessage } from "@/components/ui";
import { QuickStatus } from "@/components/QuickStatus";
import { statusByKey } from "@/lib/statuses";
import { notifyPartner } from "@/lib/push";
import { CallsCard, ClockCard, MemoryCard, PlansCard, StreakCard } from "@/components/HomeExtras";

type Shown = {
  photo: string | null;
  photoAt: string | null;
  message: string | null;
  messageAt: string | null;
  status: string | null;
  statusAt: string | null;
};

/** Nejnovější fotka člověka: z nástěnky nebo poslední fotka dne – podle toho, co je novější. */
function pick(board: Board | null, latest: DailyPhoto | null): Shown {
  const boardPhotoAt = board?.photo_path ? board.updated_at : null;
  const useDaily = latest && (!boardPhotoAt || latest.created_at > boardPhotoAt);
  return {
    photo: useDaily ? latest!.photo_path : (board?.photo_path ?? null),
    photoAt: useDaily ? latest!.created_at : boardPhotoAt,
    message: board?.message ?? null,
    messageAt: board?.message ? board.updated_at : null,
    status: board?.status ?? null,
    statusAt: board?.status_at ?? null,
  };
}

export function HomeScreen() {
  const { me, partner } = useCouple();
  const [boards, setBoards] = useState<Board[]>([]);
  const [latest, setLatest] = useState<Record<string, DailyPhoto | null>>({});
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [b, pm, pp] = await Promise.all([
      sb.from("boards").select("*"),
      sb.from("daily_photos").select("*").eq("user_id", me.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      sb.from("daily_photos").select("*").eq("user_id", partner.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    setBoards((b.data as Board[]) ?? []);
    setLatest({ [me.id]: (pm.data as DailyPhoto) ?? null, [partner.id]: (pp.data as DailyPhoto) ?? null });
    setLoaded(true);
  }, [me.id, partner.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("home", ["boards", "daily_photos"], load);

  const myBoard = boards.find((b) => b.user_id === me.id) ?? null;
  const theirBoard = boards.find((b) => b.user_id === partner.id) ?? null;
  const theirs = pick(theirBoard, latest[partner.id] ?? null);
  const mine = pick(myBoard, latest[me.id] ?? null);

  return (
    <div className="space-y-4">
      {!loaded ? (
        <div className="aspect-[4/5] animate-pulse rounded-[2rem] bg-sand" />
      ) : (
        <PartnerCard partner={partner} shown={theirs} />
      )}

      <section className="card">
        <h2 className="section-title">Rychlé info</h2>
        <p className="-mt-2 mb-3 text-sm text-muted">Jedním ťuknutím dáš vědět, jak na tom jsi. Přijde to i do chatu.</p>
        <QuickStatus current={myBoard?.status} onSent={load} />
      </section>

      <ClockCard />
      <CallsCard />
      <PlansCard />
      <Progress />
      <StreakCard />

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title mb-0">Tvoje nástěnka</h2>
          <button className="btn-soft px-3 py-2 text-sm" onClick={() => setEditing(true)}>
            <Pencil size={15} /> Upravit
          </button>
        </div>
        <p className="-mt-1 mb-3 text-sm text-muted">Tohle uvidí {partner.display_name} hned po otevření. Zůstane tu, dokud to nezměníš.</p>
        <div className="flex gap-3">
          <div className="h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-sand">
            {mine.photo ? (
              <PrivateImage bucket="daily-photos" path={mine.photo} alt="Tvoje fotka" className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-muted">
                <ImageOff size={20} />
              </div>
            )}
          </div>
          <p className={`min-w-0 flex-1 whitespace-pre-line text-sm ${mine.message ? "" : "text-muted"}`}>
            {mine.message ?? "Zatím žádný vzkaz."}
          </p>
        </div>
      </section>

      <MemoryCard />

      <Link href="/chat" className="card flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-rose-soft text-rose">
          <MessageCircle size={20} />
        </span>
        <span className="flex-1 font-semibold">Napsat {g(partner, "mu", "jí")} do chatu</span>
      </Link>

      <EditBoard open={editing} onClose={() => setEditing(false)} board={myBoard} onSaved={load} />
    </div>
  );
}

function PartnerCard({ partner, shown }: { partner: Profile; shown: Shown }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[2rem] bg-paper shadow-[0_8px_30px_rgba(30,36,33,0.10)]">
      <div className="relative">
        {shown.photo ? (
          <PrivateImage bucket="daily-photos" path={shown.photo} alt={`Fotka – ${partner.display_name}`} className="aspect-[4/5] w-full object-cover" />
        ) : (
          <div className="grid aspect-[4/3] place-items-center bg-sand text-center text-muted">
            <div>
              <Camera size={32} className="mx-auto mb-2" />
              <p className="text-sm">Od {g(partner, "něj", "ní")} tu zatím není žádná fotka.</p>
            </div>
          </div>
        )}
        <div className="absolute left-3 top-3 rounded-full bg-paper/90 px-3 py-1 text-sm font-bold backdrop-blur">{partner.display_name}</div>
        {shown.photoAt && (
          <div className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
            {relativeTime(shown.photoAt)}
          </div>
        )}
      </div>
      <div className="p-5">
        {shown.status && statusByKey(shown.status) && <StatusChip status={shown.status} at={shown.statusAt} />}
        {shown.message ? (
          <>
            <Quote size={20} className="mb-1 text-honey" />
            <p className="whitespace-pre-line font-serif text-xl leading-snug">{shown.message}</p>
            <p className="mt-2 text-xs text-muted">{relativeTime(shown.messageAt!)}</p>
          </>
        ) : (
          <p className="text-muted">
            {partner.display_name} zatím {g(partner, "nenechal", "nenechala")} žádný vzkaz.
          </p>
        )}
      </div>
    </motion.section>
  );
}

function Progress() {
  const today = todayISO();
  const total = totalDays();
  const done = Math.min(total, Math.max(0, diffDays(startDate(), today)));
  const left = Math.max(0, diffDays(today, endDate()));
  const pct = Math.round((done / total) * 100);
  return (
    <Link href="/kapsle" className="card block">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-serif text-lg font-semibold">Do setkání</span>
        <span className="font-serif text-2xl font-semibold text-rose">{left}</span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-sand">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-sage to-rose" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1 }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">Za vámi {pct} %</p>
    </Link>
  );
}

function EditBoard({ open, onClose, board, onSaved }: { open: boolean; onClose: () => void; board: Board | null; onSaved: () => void }) {
  const { me } = useCouple();
  const [message, setMessage] = useState(board?.message ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessage(board?.message ?? "");
    setPhoto(null);
    setRemovePhoto(false);
    setError("");
  }, [open, board]);

  const save = async (opts?: { clear?: boolean }) => {
    setBusy(true);
    setError("");
    try {
      const sb = getSupabase();
      if (opts?.clear) {
        const { error } = await sb.from("boards").delete().eq("user_id", me.id);
        if (error) throw error;
      } else {
        let photo_path = removePhoto ? null : (board?.photo_path ?? null);
        if (photo) {
          const small = await compressImage(photo, 0.5, 1600);
          photo_path = await uploadFile("daily-photos", `${me.id}/board/${randomId()}.jpg`, small, "image/jpeg");
        }
        const { error } = await sb
          .from("boards")
          .upsert({ user_id: me.id, message: message.trim() || null, photo_path, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (error) throw error;
        void notifyPartner(`${me.display_name} má novou nástěnku`, message.trim() || "Nová fotka", "/", "board");
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const hasPhoto = !!photo || (!!board?.photo_path && !removePhoto);

  return (
    <Sheet open={open} onClose={onClose} title="Tvoje nástěnka">
      <div className="space-y-3">
        <div>
          <label className="label" htmlFor="board-msg">Vzkaz</label>
          <textarea id="board-msg" className="field resize-none" rows={4} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
          <p className="mt-1 text-right text-[11px] text-muted">{message.length}/500</p>
        </div>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { setPhoto(e.target.files?.[0] ?? null); setRemovePhoto(false); }} />
        <div className="flex gap-2">
          <button type="button" className="btn-soft flex-1 text-sm" onClick={() => input.current?.click()}>
            <Camera size={16} /> {photo ? "Fotka vybraná" : hasPhoto ? "Změnit fotku" : "Přidat fotku"}
          </button>
          {hasPhoto && (
            <button type="button" className="btn-soft text-sm" onClick={() => { setPhoto(null); setRemovePhoto(true); }} aria-label="Odebrat fotku">
              <ImageOff size={16} />
            </button>
          )}
        </div>
        <p className="text-xs text-muted">Když nahraješ novou fotku dne, ukáže se automaticky ta novější.</p>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full" disabled={busy} onClick={() => save()}>
          {busy ? <Spinner /> : "Uložit"}
        </button>
        {board && (
          <button className="btn-ghost w-full text-sm" disabled={busy} onClick={() => save({ clear: true })}>
            <Trash2 size={16} /> Smazat vzkaz i fotku
          </button>
        )}
      </div>
    </Sheet>
  );
}

function StatusChip({ status, at }: { status: string; at: string | null }) {
  const s = statusByKey(status)!;
  return (
    <motion.div
      key={status + at}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="mb-3 flex items-center gap-2 rounded-2xl bg-sand px-3 py-2 text-sm font-semibold"
    >
      <s.Icon size={18} color={s.color} className="shrink-0" />
      <span className="min-w-0 flex-1">{s.label}</span>
      {at && <span className="shrink-0 text-xs font-normal text-muted">{relativeTime(at)}</span>}
    </motion.div>
  );
}
