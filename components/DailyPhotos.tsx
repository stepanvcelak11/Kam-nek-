"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Hourglass, ImagePlus, Lock } from "lucide-react";
import { ReactionIcon } from "./icons";
import { notifyPartner } from "@/lib/push";
import { getSupabase } from "@/lib/supabase/client";
import { compressImage, randomId, uploadFile } from "@/lib/media";
import { REACTIONS } from "@/lib/config";
import type { DailyPhoto, PhotoReaction } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { ErrorText, PrivateImage, Spinner, errorMessage } from "./ui";
import { g } from "@/lib/grammar";

export function DailyPhotos({ day }: { day: string }) {
  const { me, partner } = useCouple();
  const [mine, setMine] = useState<DailyPhoto | null>(null);
  const [theirs, setTheirs] = useState<DailyPhoto | null>(null);
  const [partnerUploaded, setPartnerUploaded] = useState(false);
  const [reactions, setReactions] = useState<PhotoReaction[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [{ data: photos }, { data: status }] = await Promise.all([
      sb.from("daily_photos").select("*").eq("day", day),
      sb.rpc("partner_status", { p_day: day }),
    ]);
    const list = (photos as DailyPhoto[]) ?? [];
    const m = list.find((p) => p.user_id === me.id) ?? null;
    const t = list.find((p) => p.user_id === partner.id) ?? null;
    setMine(m);
    setTheirs(t);
    setPartnerUploaded(Boolean((status as { partner_has_photo: boolean }[] | null)?.[0]?.partner_has_photo));
    const ids = list.map((p) => p.id);
    if (ids.length) {
      const { data: r } = await sb.from("photo_reactions").select("*").in("photo_id", ids);
      setReactions((r as PhotoReaction[]) ?? []);
    } else setReactions([]);
    setLoaded(true);
  }, [day, me.id, partner.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("photos", ["daily_photos", "photo_reactions"], load);

  const react = async (photo: DailyPhoto, emoji: string) => {
    const sb = getSupabase();
    const current = reactions.find((r) => r.photo_id === photo.id && r.user_id === me.id);
    if (current?.emoji === emoji) {
      setReactions((rs) => rs.filter((r) => r.id !== current.id));
      await sb.from("photo_reactions").delete().eq("id", current.id);
    } else {
      setReactions((rs) => [
        ...rs.filter((r) => !(r.photo_id === photo.id && r.user_id === me.id)),
        { id: "tmp", photo_id: photo.id, user_id: me.id, emoji },
      ]);
      await sb.from("photo_reactions").upsert({ photo_id: photo.id, user_id: me.id, emoji }, { onConflict: "photo_id,user_id" });
    }
    void load();
  };

  return (
    <section className="card">
      <h2 className="section-title">
        <Camera size={20} className="text-rose" /> Fotka dne
      </h2>

      {!loaded ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="aspect-[3/4] animate-pulse rounded-2xl bg-sand" />
          <div className="aspect-[3/4] animate-pulse rounded-2xl bg-sand" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {/* Moje */}
          {mine ? (
            <PhotoCard photo={mine} label="Ty" reactions={reactions.filter((r) => r.photo_id === mine.id && r.user_id === partner.id)} />
          ) : (
            <UploadCard day={day} onDone={load} />
          )}

          {/* Partnerova */}
          <AnimatePresence mode="wait">
            {theirs ? (
              <motion.div key="open" initial={{ opacity: 0, scale: 0.95, filter: "blur(12px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ duration: 0.6 }}>
                <PhotoCard photo={theirs} label={partner.display_name} reactions={[]} />
                <div className="mt-2 flex justify-between">
                  {REACTIONS.map((e) => {
                    const on = reactions.some((r) => r.photo_id === theirs.id && r.user_id === me.id && r.emoji === e);
                    return (
                      <motion.button
                        whileTap={{ scale: 1.4 }}
                        key={e}
                        onClick={() => react(theirs, e)}
                        className={`grid h-9 w-9 place-items-center rounded-full transition ${on ? "bg-rose-soft ring-2 ring-rose" : "bg-sand"}`}
                        aria-label="Reagovat"
                      >
                        <ReactionIcon value={e} />
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            ) : partnerUploaded ? (
              <motion.div key="locked" className="relative flex aspect-[3/4] flex-col items-center justify-center overflow-hidden rounded-2xl p-3 text-center">
                <div className="absolute inset-0 scale-110 bg-[radial-gradient(circle_at_30%_30%,#f6dcd6,#e2a948_45%,#8fa58a)] blur-xl" />
                <div className="absolute inset-0 bg-paper/30 backdrop-blur-2xl" />
                <div className="relative">
                  <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-paper/80">
                    <Lock size={20} className="text-rose" />
                  </div>
                  <p className="text-sm font-semibold leading-snug">
                    {partner.display_name} už {g(partner, "poslal", "poslala")} fotku.
                    <br />
                    <span className="font-normal">Nahraj svou dnešní fotku a odemkni tu {g(partner, "jeho", "její")}.</span>
                  </p>
                </div>
              </motion.div>
            ) : (
              <div className="flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-3 text-center text-sm text-muted">
                <Hourglass size={24} className="mb-1 text-honey" />
                {partner.display_name} ještě nic {g(partner, "nenahrál", "nenahrála")}
              </div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

function PhotoCard({ photo, label, reactions }: { photo: DailyPhoto; label: string; reactions: PhotoReaction[] }) {
  return (
    <figure>
      <div className="relative">
        <PrivateImage bucket="daily-photos" path={photo.photo_path} alt={`Fotka dne – ${label}`} className="aspect-[3/4] w-full rounded-2xl object-cover" />
        <span className="absolute left-2 top-2 rounded-full bg-paper/85 px-2 py-0.5 text-xs font-bold">{label}</span>
        {reactions.length > 0 && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -bottom-2 right-2 flex gap-1 rounded-full bg-paper px-2 py-1 shadow">
            {reactions.map((r) => (
              <ReactionIcon key={r.id} value={r.emoji} size={16} />
            ))}
          </motion.span>
        )}
      </div>
      {photo.caption && <figcaption className="mt-2 text-sm leading-snug">{photo.caption}</figcaption>}
    </figure>
  );
}

function UploadCard({ day, onDone }: { day: string; onDone: () => void }) {
  const { me } = useCouple();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const small = await compressImage(file);
      const path = `${me.id}/${day}-${randomId()}.jpg`;
      await uploadFile("daily-photos", path, small, "image/jpeg");
      const { error } = await getSupabase()
        .from("daily_photos")
        .insert({ user_id: me.id, day, photo_path: path, caption: caption.trim() || null });
      if (error) throw error;
      void notifyPartner(`${me.display_name} ${g(me, "nahrál", "nahrála")} fotku dne`, caption.trim() || "Nahraj svou a odemkni ji.", "/dnes", "photo");
      onDone();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => input.current?.click()}
        className="relative flex aspect-[3/4] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-rose/50 bg-rose-soft/40 text-sm font-semibold text-rose"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Náhled" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <>
            <ImagePlus size={30} className="mb-1" />
            Přidat svou fotku
          </>
        )}
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      {file && (
        <>
          <textarea
            className="field resize-none text-sm"
            rows={2}
            maxLength={140}
            placeholder="Popisek (nepovinný)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
          <p className="-mt-1 text-right text-[11px] text-muted">{caption.length}/140</p>
          <button className="btn-primary w-full text-sm" onClick={submit} disabled={busy}>
            {busy ? <Spinner /> : "Odeslat"}
          </button>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
