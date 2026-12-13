"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Hourglass, MessagesSquare, Phone, Send, Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { CATEGORY_LABEL, questionAt } from "@/lib/questions";
import type { Answer, CallTopic, QuestionComment } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { Avatar, ErrorText, Spinner, errorMessage } from "./ui";
import { g } from "@/lib/grammar";
import { notifyPartner } from "@/lib/push";

export function QuestionOfDay({ day, questionIndex }: { day: string; questionIndex: number }) {
  const { me, partner } = useCouple();
  const q = questionAt(questionIndex);
  const [mine, setMine] = useState<Answer | null>(null);
  const [theirs, setTheirs] = useState<Answer | null>(null);
  const [partnerAnswered, setPartnerAnswered] = useState(false);
  const [topic, setTopic] = useState<CallTopic | null>(null);
  const [comments, setComments] = useState<QuestionComment[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [a, s, t, c] = await Promise.all([
      sb.from("answers").select("*").eq("day", day),
      sb.rpc("partner_status", { p_day: day }),
      sb.from("call_topics").select("*").eq("day", day).maybeSingle(),
      sb.from("question_comments").select("*").eq("day", day).order("created_at"),
    ]);
    const list = (a.data as Answer[]) ?? [];
    setMine(list.find((x) => x.user_id === me.id) ?? null);
    setTheirs(list.find((x) => x.user_id === partner.id) ?? null);
    setPartnerAnswered(Boolean((s.data as { partner_has_answer: boolean }[] | null)?.[0]?.partner_has_answer));
    setTopic((t.data as CallTopic) ?? null);
    setComments((c.data as QuestionComment[]) ?? []);
    setLoaded(true);
  }, [day, me.id, partner.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("question", ["answers", "call_topics", "question_comments"], load);

  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <Sparkles size={20} className="text-honey" /> Otázka dne
        </h2>
        <span className="rounded-full bg-sand px-2.5 py-1 text-xs font-semibold text-muted">{CATEGORY_LABEL[q.category] ?? "Otázka"}</span>
      </div>
      <p className="mb-4 mt-3 font-serif text-xl font-medium leading-snug">{q.text}</p>

      {!loaded ? (
        <div className="h-32 animate-pulse rounded-2xl bg-sand" />
      ) : !mine ? (
        <AnswerForm day={day} questionIndex={questionIndex} partnerAnswered={partnerAnswered} onDone={load} />
      ) : !theirs ? (
        <div className="space-y-3">
          <AnswerBubble who="Ty" text={mine.my_answer} />
          <div className="flex items-center gap-3 rounded-2xl bg-sand p-4">
            <Hourglass className="shrink-0 animate-pulse text-honey" />
            <p className="text-sm">
              Čekáme, až odpoví {partner.display_name}. Pak uvidíte odpovědi navzájem a můžete je probrat.
            </p>
          </div>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 20 }} className="space-y-3">
          <AnswerBubble who={partner.display_name} text={theirs.my_answer} profile={partner} />
          <AnswerBubble who="Ty" text={mine.my_answer} profile={me} mine />
          <TopicButton day={day} questionIndex={questionIndex} topic={topic} onDone={load} />
          <Discussion day={day} comments={comments} onDone={load} />
        </motion.div>
      )}
    </section>
  );
}

function AnswerBubble({ who, text, profile, mine }: { who: string; text: string; profile?: import("@/lib/types").Profile; mine?: boolean }) {
  return (
    <div className={`flex gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
      {profile && <Avatar profile={profile} size={32} />}
      <div className={`min-w-0 flex-1 rounded-2xl p-3.5 ${mine ? "bg-rose-soft" : "bg-sand"}`}>
        <p className="text-xs font-bold text-muted">{who}</p>
        <p className="mt-0.5 whitespace-pre-line">{text}</p>
      </div>
    </div>
  );
}

function AnswerForm({ day, questionIndex, partnerAnswered, onDone }: { day: string; questionIndex: number; partnerAnswered: boolean; onDone: () => void }) {
  const { me, partner } = useCouple();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await getSupabase()
      .from("answers")
      .insert({ user_id: me.id, day, question_index: questionIndex, my_answer: answer.trim() });
    if (error) {
      setError(errorMessage(error));
      setBusy(false);
      return;
    }
    void notifyPartner(`${me.display_name} ${g(me, "odpověděl", "odpověděla")} na otázku dne`, "Odpověz taky a uvidíte to navzájem.", "/dnes", "answer");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {partnerAnswered && (
        <p className="rounded-2xl bg-honey/20 px-3 py-2 text-sm font-semibold">
          {partner.display_name} už {g(partner, "odpověděl", "odpověděla")}. Odpověď uvidíš, až odešleš svou.
        </p>
      )}
      <textarea className="field resize-none" rows={3} maxLength={1000} required aria-label="Tvoje odpověď" value={answer} onChange={(e) => setAnswer(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      <button className="btn-primary w-full" disabled={busy || !answer.trim()}>
        {busy ? <Spinner /> : (
          <>
            <Send size={16} /> Odeslat odpověď
          </>
        )}
      </button>
    </form>
  );
}

function TopicButton({ day, questionIndex, topic, onDone }: { day: string; questionIndex: number; topic: CallTopic | null; onDone: () => void }) {
  const { me } = useCouple();
  return (
    <button
      onClick={async () => {
        await getSupabase().from("call_topics").insert({ day, question_index: questionIndex, added_by: me.id });
        onDone();
      }}
      disabled={!!topic}
      className={`btn w-full text-sm ${topic ? "bg-sage-soft text-ink" : "bg-sand text-ink"}`}
    >
      <Phone size={16} />
      {topic ? (topic.done ? "Probráno na hovoru" : "Je v seznamu k hovoru") : "Probrat večer na hovoru"}
    </button>
  );
}

export function Discussion({ day, comments, onDone, readOnly = false }: { day: string; comments: QuestionComment[]; onDone?: () => void; readOnly?: boolean }) {
  const { me, partner } = useCouple();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    await getSupabase().from("question_comments").insert({ day, user_id: me.id, body: body.trim() });
    void notifyPartner(`${me.display_name} k otázce dne`, body.trim(), "/dnes", "comment");
    setBody("");
    setBusy(false);
    onDone?.();
  };

  if (readOnly && comments.length === 0) return null;
  return (
    <div className="rounded-2xl border border-line p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-muted">
        <MessagesSquare size={14} /> Pobavte se o tom
      </p>
      <div className="space-y-1.5">
        {comments.map((c) => {
          const mineC = c.user_id === me.id;
          return (
            <div key={c.id} className={`flex ${mineC ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${mineC ? "rounded-br-sm bg-rose text-on-accent" : "rounded-bl-sm bg-sand"}`}>
                {!mineC && <p className="text-[11px] font-bold text-muted">{partner.display_name}</p>}
                {c.body}
              </div>
            </div>
          );
        })}
      </div>
      {!readOnly && (
        <form onSubmit={send} className="mt-2 flex gap-2">
          <input ref={input} className="field py-2.5 text-sm" aria-label="Komentář" maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
          <button className="btn-primary px-3" disabled={busy || !body.trim()} aria-label="Odeslat">
            <Send size={16} />
          </button>
        </form>
      )}
    </div>
  );
}
