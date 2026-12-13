"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { dayNumber, diffDays, endDate, greeting, plural, todayISO, totalDays } from "@/lib/dates";
import type { DailyPhoto, WelcomeNote } from "@/lib/types";
import { useCouple } from "./CoupleProvider";
import { PrivateImage } from "./ui";
import { g } from "@/lib/grammar";

type Content = { photo: string | null; message: string | null; caption: string | null; from: "note" | "photo" | "none" };

const SEEN_KEY = "welcome-seen";

/** Úvodní obrazovka: fotka a vzkaz od partnera při otevření aplikace. */
export function WelcomeSplash() {
  const { me, partner, welcomeRequest } = useCouple();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState<Content | null>(null);

  useEffect(() => {
    // Ukáže se jednou za spuštění aplikace (session) nebo na vyžádání z profilu
    if (welcomeRequest === 0 && sessionStorage.getItem(SEEN_KEY)) return;
    let alive = true;
    (async () => {
      const sb = getSupabase();
      const { data: note } = await sb
        .from("welcome_notes")
        .select("*")
        .eq("recipient_id", me.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<WelcomeNote>();
      let c: Content = { photo: null, message: null, caption: null, from: "none" };
      if (note) c = { photo: note.photo_path, message: note.message, caption: null, from: "note" };
      if (!c.photo) {
        // Záloha: poslední partnerova fotka dne, kterou smím vidět
        const { data: ph } = await sb
          .from("daily_photos")
          .select("*")
          .eq("user_id", partner.id)
          .order("day", { ascending: false })
          .limit(1)
          .maybeSingle<DailyPhoto>();
        if (ph) c = { ...c, photo: ph.photo_path, caption: ph.caption, from: c.from === "none" ? "photo" : c.from };
      }
      if (!alive) return;
      setContent(c);
      setOpen(true);
    })();
    return () => {
      alive = false;
    };
  }, [me.id, partner.id, welcomeRequest]);

  const close = () => {
    sessionStorage.setItem(SEEN_KEY, "1");
    setOpen(false);
  };

  const today = todayISO();
  const n = dayNumber(today);
  const left = Math.max(0, diffDays(today, endDate()));

  return (
    <AnimatePresence>
      {open && content && (
        <motion.div
          className="fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col overflow-y-auto bg-cream"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.4 }}
        >
          <div className="pt-safe flex flex-1 flex-col px-6 pb-8 pt-10">
            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15 }}
              className="text-sm font-semibold uppercase tracking-widest text-muted"
            >
              {n >= 1 && n <= totalDays() ? `Den ${n} · ještě ${left} ${plural(left, "den", "dny", "dní")}` : ""}
            </motion.p>
            <motion.h1
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mt-1 font-serif text-4xl font-semibold"
            >
              {greeting()}, {me.display_name}
            </motion.h1>

            {content.photo && (
              <motion.div
                initial={{ rotate: -4, scale: 0.9, opacity: 0 }}
                animate={{ rotate: -2, scale: 1, opacity: 1 }}
                transition={{ delay: 0.4, type: "spring", damping: 14 }}
                className="mx-auto mt-8 w-full max-w-[340px] rounded-md bg-paper p-3 pb-10 shadow-[0_10px_40px_rgba(59,47,42,0.15)]"
              >
                <PrivateImage bucket="daily-photos" path={content.photo} alt="Fotka od partnera" className="aspect-[4/5] w-full rounded-sm object-cover" />
                {content.caption && <p className="mt-3 text-center font-serif text-muted italic">{content.caption}</p>}
              </motion.div>
            )}

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="mt-8"
            >
              {content.message ? (
                <div className="card relative bg-paper p-5">
                  <Heart className="absolute -top-3 left-5 fill-rose text-rose" size={22} />
                  <p className="whitespace-pre-line font-serif text-lg leading-relaxed">{content.message}</p>
                  <p className="mt-3 text-right text-sm font-semibold text-rose">— {partner.display_name}</p>
                </div>
              ) : (
                <p className="text-center text-muted">
                  {content.from === "none"
                    ? `Až ti ${partner.display_name} pošle fotku nebo vzkaz, uvidíš je tady.`
                    : `Poslední fotka, kterou ${g(partner, "poslal", "poslala")} ${partner.display_name} 💛`}
                </p>
              )}
            </motion.div>

            <div className="flex-1" />
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              onClick={close}
              className="btn-primary mt-8 w-full py-4 text-lg"
            >
              Jdeme na to ❤️
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
