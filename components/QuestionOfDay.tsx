"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Hourglass, MessageCircleHeart, Send, Sparkles, X } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { CATEGORY_LABEL, questionAt } from "@/lib/questions";
import type { Answer, CallTopic, GuessRating, QuestionComment } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { ErrorText, Spinner, errorMessage } from "./ui";
import { g } from "@/lib/grammar";

export function QuestionOfDay({ day, questionIndex }: { day: string; questionIndex: number }) {
  const { me, partner, refreshScore } = useCouple();
  const q = questionAt(questionIndex);
  const [mine, setMine] = useState<Answer | null>(null);
  const [theirs, setTheirs] = useState<Answer | null>(null);
  const [partnerAnswered, setPartnerAnswered] = useState(false);
  const [ratings, setRatings] = useState<GuessRating[]>([]);
  const [topic, setTopic] = useState<CallTopic | null>(null);
  const [comments, setComments] = useState<QuestionComment[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [a, s, r, t, c] = await Promise.all([
      sb.from("answers").select("*").eq("day", day),
      sb.rpc("partner_status", { p_day: day }),
      sb.from("guess_ratings").select("*").eq("day", day),
      sb.from("call_topics").select("*").eq("day", day).maybeSingle(),
      sb.from("question_comments").select("*").eq("day", day).order("created_at"),
    ]);
    const list = (a.data as Answer[]) ?? [];
    setMine(list.find((x) => x.user_id === me.id) ?? null);
    setTheirs(list.find((x) => x.user_id === partner.id) ?? null);
    setPartnerAnswered(Boolean((s.data as { partner_has_answer: boolean }[] | null)?.[0]?.partner_has_answer));
    setRatings((r.data as GuessRating[]) ?? []);
    setTopic((t.data as CallTopic) ?? null);
    setComments((c.data as QuestionComment[]) ?? []);
    setLoaded(true);
  }, [day, me.id, partner.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("question", ["answers", "guess_ratings", "call_topics", "question_comments"], load);

  const revealed = Boolean(mine && theirs);

  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <Sparkles size={20} className="text-honey" /> Tipovačka
        </h2>
        <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-semibold text-muted">{CATEGORY_LABEL[q.category] ?? "Otázka"}</span>
      </div>
      <p className="mb-4 mt-3 font-serif text-xl leading-snug">{q.text}</p>

      {!loaded ? (
        <div className="h-32 animate-pulse rounded-2xl bg-sand" />
      ) : !mine ? (
        <AnswerForm day={day} questionIndex={questionIndex} partnerAnswered={partnerAnswered} onDone={load} />
      ) : !revealed ? (
        <div className="flex items-center gap-3 rounded-2xl bg-cream p-4">
          <Hourglass className="shrink-0 animate-pulse text-honey" />
          <div>
            <p className="font-semibold">Čekáme, až odpoví {partner.display_name}…</p>
            <p className="text-sm text-muted">Jakmile odpoví, karta se odemkne.</p>
          </div>
        </div>
      ) : (
        <Reveal
          day={day}
          questionIndex={questionIndex}
          mine={mine}
          theirs={theirs!}
          ratings={ratings}
          topic={topic}
          comments={comments}
          reload={async () => {
            await load();
            await refreshScore();
          }}
        />
      )}
    </section>
  );
}

function AnswerForm({ day, questionIndex, partnerAnswered, onDone }: { day: string; questionIndex: number; partnerAnswered: boolean; onDone: () => void }) {
  const { me, partner } = useCouple();
  const [answer, setAnswer] = useState("");
  const [guess, setGuess] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await getSupabase()
      .from("answers")
      .insert({ user_id: me.id, day, question_index: questionIndex, my_answer: answer.trim(), partner_guess: guess.trim() });
    if (error) {
      setError(errorMessage(error));
      setBusy(false);
      return;
    }
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {partnerAnswered && (
        <motion.p initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="rounded-2xl bg-honey/20 px-3 py-2 text-sm font-semibold">
          ✨ {partner.display_name} už {g(partner, "odpověděl", "odpověděla")}, jsi na řadě!
        </motion.p>
      )}
      <div>
        <label className="label">Moje odpověď</label>
        <textarea className="field resize-none" rows={2} maxLength={1000} required value={answer} onChange={(e) => setAnswer(e.target.value)} />
      </div>
      <div>
        <label className="label">Co podle mě odpoví {partner.display_name}</label>
        <textarea className="field resize-none" rows={2} maxLength={1000} required value={guess} onChange={(e) => setGuess(e.target.value)} />
      </div>
      <p className="text-xs text-muted">Po odeslání už odpověď nejde změnit.</p>
      <ErrorText>{error}</ErrorText>
      <button className="btn-primary w-full" disabled={busy || !answer.trim() || !guess.trim()}>
        {busy ? <Spinner /> : (
          <>
            <Send size={16} /> Odeslat
          </>
        )}
      </button>
    </form>
  );
}

export function Reveal({
  day,
  questionIndex,
  mine,
  theirs,
  ratings,
  topic,
  comments,
  reload,
  readOnly = false,
}: {
  day: string;
  questionIndex: number;
  mine: Answer;
  theirs: Answer;
  ratings: GuessRating[];
  topic: CallTopic | null;
  comments: QuestionComment[];
  reload: () => void | Promise<void>;
  readOnly?: boolean;
}) {
  const { me, partner } = useCouple();
  const myRating = ratings.find((r) => r.rater_id === me.id); // hodnotím tip partnera
  const theirRating = ratings.find((r) => r.rater_id === partner.id); // partner hodnotí můj tip

  const rate = async (correct: boolean) => {
    await getSupabase()
      .from("guess_ratings")
      .upsert({ day, rater_id: me.id, guesser_id: partner.id, correct }, { onConflict: "day,rater_id" });
    await reload();
  };

  const addTopic = async () => {
    await getSupabase().from("call_topics").insert({ day, question_index: questionIndex, added_by: me.id });
    await reload();
  };

  return (
    <motion.div initial={{ opacity: 0, rotateX: -15, y: 10 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ type: "spring", damping: 18 }} className="space-y-3">
      <Pair
        title={`Odpověď: ${partner.display_name}`}
        real={theirs.my_answer}
        guessLabel="Tvůj tip"
        guess={mine.partner_guess}
        verdict={theirRating ? (theirRating.correct ? "hit" : "miss") : "pending"}
        verdictText={theirRating ? (theirRating.correct ? "Trefa! +1 pro tebe" : "Vedle") : `${partner.display_name} ještě ${g(partner, "nehodnotil", "nehodnotila")}`}
      />
      <Pair
        title="Tvoje odpověď"
        real={mine.my_answer}
        guessLabel={`Tip: ${partner.display_name}`}
        guess={theirs.partner_guess}
        verdict={myRating ? (myRating.correct ? "hit" : "miss") : "pending"}
        actions={
          readOnly ? null : (
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => rate(true)}
                className={`btn flex-1 text-sm ${myRating?.correct === true ? "bg-sage text-white" : "bg-sage-soft text-ink"}`}
              >
                <Check size={16} /> Trefa! +1 bod
              </button>
              <button
                onClick={() => rate(false)}
                className={`btn flex-1 text-sm ${myRating?.correct === false ? "bg-ink text-white" : "bg-sand text-ink"}`}
              >
                <X size={16} /> Vedle
              </button>
            </div>
          )
        }
      />

      {!readOnly && (
        <button onClick={addTopic} disabled={!!topic} className={`btn w-full text-sm ${topic ? "bg-sage-soft text-ink" : "bg-rose-soft text-ink"}`}>
          <MessageCircleHeart size={18} />
          {topic ? (topic.done ? "Probráno na hovoru ✓" : "V seznamu k hovoru ✓") : "Probrat večer na hovoru"}
        </button>
      )}

      <Comments day={day} comments={comments} reload={reload} readOnly={readOnly} />
    </motion.div>
  );
}

function Pair({
  title,
  real,
  guessLabel,
  guess,
  verdict,
  verdictText,
  actions,
}: {
  title: string;
  real: string;
  guessLabel: string;
  guess: string;
  verdict: "hit" | "miss" | "pending";
  verdictText?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-cream p-3.5">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{title}</p>
      <p className="mt-1 whitespace-pre-line font-medium">{real}</p>
      <div className="my-3 border-t border-dashed border-line" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{guessLabel}</p>
          <p className="mt-1 whitespace-pre-line">{guess}</p>
        </div>
        <AnimatePresence>
          {verdict !== "pending" && (
            <motion.span initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${verdict === "hit" ? "bg-sage text-white" : "bg-line text-muted"}`}>
              {verdict === "hit" ? "Trefa" : "Vedle"}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {verdictText && <p className="mt-2 text-xs text-muted">{verdictText}</p>}
      {actions}
    </div>
  );
}

function Comments({ day, comments, reload, readOnly }: { day: string; comments: QuestionComment[]; reload: () => void | Promise<void>; readOnly: boolean }) {
  const { me, partner } = useCouple();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    await getSupabase().from("question_comments").insert({ day, user_id: me.id, body: body.trim() });
    setBody("");
    setBusy(false);
    await reload();
  };

  if (readOnly && comments.length === 0) return null;
  return (
    <div className="space-y-2">
      {comments.map((c) => {
        const mineC = c.user_id === me.id;
        return (
          <div key={c.id} className={`flex ${mineC ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${mineC ? "rounded-br-sm bg-rose-soft" : "rounded-bl-sm bg-sand"}`}>
              {!mineC && <p className="text-[11px] font-bold text-muted">{partner.display_name}</p>}
              {c.body}
            </div>
          </div>
        );
      })}
      {!readOnly && (
        <form onSubmit={send} className="flex gap-2">
          <input className="field py-2.5 text-sm" placeholder="Napiš komentář…" maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
          <button className="btn-primary px-3" disabled={busy || !body.trim()} aria-label="Odeslat komentář">
            <Send size={16} />
          </button>
        </form>
      )}
    </div>
  );
}
