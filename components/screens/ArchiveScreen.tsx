"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Search } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { dayNumber, formatCzDate, questionIndexFor, todayISO } from "@/lib/dates";
import { questionAt } from "@/lib/questions";
import type { Answer, DailyPhoto, QuestionComment } from "@/lib/types";
import { useCouple } from "@/components/CoupleProvider";
import { PrivateImage } from "@/components/ui";
import { useRealtime } from "@/lib/useRealtime";

type Day = {
  day: string;
  photos: DailyPhoto[];
  answers: Answer[];
  comments: QuestionComment[];
  questionIndex: number;
};

export function ArchiveScreen() {
  const { me, partner } = useCouple();
  const [days, setDays] = useState<Day[] | null>(null);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const sb = getSupabase();
    const today = todayISO();
    const [p, a, c] = await Promise.all([
      sb.from("daily_photos").select("*").lt("day", today),
      sb.from("answers").select("*").lt("day", today),
      sb.from("question_comments").select("*").lt("day", today).order("created_at"),
    ]);
    const map = new Map<string, Day>();
    const get = (day: string) => {
      if (!map.has(day)) map.set(day, { day, photos: [], answers: [], comments: [], questionIndex: questionIndexFor(day) });
      return map.get(day)!;
    };
    ((p.data as DailyPhoto[]) ?? []).forEach((x) => get(x.day).photos.push(x));
    ((a.data as Answer[]) ?? []).forEach((x) => {
      const d = get(x.day);
      d.answers.push(x);
      d.questionIndex = x.question_index;
    });
    ((c.data as QuestionComment[]) ?? []).forEach((x) => get(x.day).comments.push(x));
    setDays([...map.values()].sort((x, y) => (x.day < y.day ? 1 : -1)));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("archive", ["daily_photos", "answers", "question_comments"], load);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (days ?? []).filter((d) => {
      if (onlyPhotos && d.photos.length === 0) return false;
      if (!q) return true;
      const hay = [questionAt(d.questionIndex).text, ...d.answers.map((a) => a.my_answer), ...d.comments.map((c) => c.body), ...d.photos.map((p) => p.caption ?? "")]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [days, onlyPhotos, query]);

  return (
    <div className="space-y-4">
      <div className="sticky top-[104px] z-20 -mx-4 space-y-2 bg-cream/90 px-4 pb-2 pt-1 backdrop-blur-md">
        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="field pl-10" placeholder="Hledat" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex gap-1.5">
          <button className={`chip ${!onlyPhotos ? "chip-on" : ""}`} onClick={() => setOnlyPhotos(false)}>
            Všechny dny
          </button>
          <button className={`chip ${onlyPhotos ? "chip-on" : ""}`} onClick={() => setOnlyPhotos(true)}>
            <Camera size={14} /> Jen s fotkami
          </button>
        </div>
      </div>

      {days === null ? (
        <div className="h-64 animate-pulse rounded-3xl bg-sand" />
      ) : filtered.length === 0 ? (
        <p className="py-16 text-center text-muted">{days.length === 0 ? "Archiv se začne plnit od zítřka." : "Nic jsme nenašli."}</p>
      ) : (
        filtered.map((d, i) => {
          const myPhoto = d.photos.find((p) => p.user_id === me.id);
          const theirPhoto = d.photos.find((p) => p.user_id === partner.id);
          const myAns = d.answers.find((a) => a.user_id === me.id);
          const theirAns = d.answers.find((a) => a.user_id === partner.id);
          return (
            <motion.article
              key={d.day}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: Math.min(i, 3) * 0.04 }}
              className="card"
            >
              <header className="mb-3 flex items-baseline justify-between">
                <h3 className="font-serif text-lg font-semibold first-letter:uppercase">{formatCzDate(d.day)}</h3>
                <span className="text-xs font-semibold text-muted">Den {dayNumber(d.day)}</span>
              </header>

              {d.photos.length > 0 && (
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {[{ p: myPhoto, who: "Ty" }, { p: theirPhoto, who: partner.display_name }].map(({ p, who }) => (
                    <figure key={who}>
                      {p ? (
                        <PrivateImage bucket="daily-photos" path={p.photo_path} alt={who} className="aspect-[3/4] w-full rounded-2xl object-cover" />
                      ) : (
                        <div className="grid aspect-[3/4] place-items-center rounded-2xl border-2 border-dashed border-line text-xs text-muted">bez fotky</div>
                      )}
                      <figcaption className="mt-1 text-xs">
                        <b>{who}</b>
                        {p?.caption ? ` · ${p.caption}` : ""}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {d.answers.length > 0 && (
                <div className="space-y-2 rounded-2xl bg-sand/60 p-3">
                  <p className="font-serif font-semibold leading-snug">{questionAt(d.questionIndex).text}</p>
                  <p className="text-sm">
                    <b>{partner.display_name}:</b> {theirAns?.my_answer ?? <span className="text-muted">bez odpovědi</span>}
                  </p>
                  <p className="text-sm">
                    <b>Ty:</b> {myAns?.my_answer ?? <span className="text-muted">bez odpovědi</span>}
                  </p>
                  {d.comments.length > 0 && (
                    <div className="space-y-1 border-t border-line pt-2">
                      {d.comments.map((c) => (
                        <p key={c.id} className="text-xs">
                          <b>{c.user_id === me.id ? "Ty" : partner.display_name}:</b> {c.body}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.article>
          );
        })
      )}
    </div>
  );
}
