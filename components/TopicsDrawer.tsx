"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, Phone, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import type { CallTopic } from "@/lib/types";
import { questionAt } from "@/lib/questions";
import { formatCzDate } from "@/lib/dates";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { Sheet } from "./ui";

function useTopics() {
  const [topics, setTopics] = useState<CallTopic[]>([]);
  const load = useCallback(async () => {
    const { data } = await getSupabase().from("call_topics").select("*").order("day", { ascending: false });
    setTopics((data as CallTopic[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("topics", ["call_topics"], load);
  return { topics, load, setTopics };
}

export function useCallTopicsCount() {
  const { topics } = useTopics();
  return topics.filter((t) => !t.done).length;
}

export function TopicsDrawer() {
  const { topicsOpen, setTopicsOpen } = useCouple();
  const { topics, load, setTopics } = useTopics();
  const open = topics.filter((t) => !t.done);
  const done = topics.filter((t) => t.done);

  const toggle = async (t: CallTopic) => {
    setTopics((all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
    await getSupabase()
      .from("call_topics")
      .update({ done: !t.done, done_at: !t.done ? new Date().toISOString() : null })
      .eq("id", t.id);
    void load();
  };
  const remove = async (t: CallTopic) => {
    setTopics((all) => all.filter((x) => x.id !== t.id));
    await getSupabase().from("call_topics").delete().eq("id", t.id);
  };

  return (
    <Sheet open={topicsOpen} onClose={() => setTopicsOpen(false)} title={
        <span className="flex items-center gap-2">
          <Phone size={20} className="text-rose" /> K večernímu hovoru
        </span>
      }>
      {topics.length === 0 && (
        <p className="py-6 text-center text-muted">
          Zatím prázdno. U odemčené otázky dne klikni na „Probrat večer na hovoru“.
        </p>
      )}
      <ul className="space-y-2">
        {[...open, ...done].map((t) => (
          <li key={t.id} className={`flex items-start gap-3 rounded-2xl border border-line p-3 ${t.done ? "opacity-50" : "bg-cream"}`}>
            <button
              onClick={() => toggle(t)}
              aria-label={t.done ? "Označit jako neprobrané" : "Označit jako probrané"}
              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${t.done ? "border-sage bg-sage text-on-accent" : "border-line bg-paper"}`}
            >
              {t.done && <Check size={14} strokeWidth={3} />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${t.done ? "line-through" : ""}`}>{questionAt(t.question_index).text}</p>
              <p className="text-xs text-muted">{formatCzDate(t.day, { weekday: undefined })}</p>
            </div>
            <button onClick={() => remove(t)} aria-label="Odebrat" className="p-1 text-muted">
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
