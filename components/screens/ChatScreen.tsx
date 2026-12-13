"use client";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCheck, Check, Send, Zap } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import type { Message } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { clockTime, dayKey } from "@/lib/time";
import { formatCzDate, todayISO, addDays } from "@/lib/dates";
import { statusByLabel } from "@/lib/statuses";
import { useCouple } from "@/components/CoupleProvider";
import { QuickStatus } from "@/components/QuickStatus";

const PAGE = 300;

export function ChatScreen() {
  const { me, partner } = useCouple();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const { data } = await sb.from("messages").select("*").order("created_at", { ascending: false }).limit(PAGE);
    const list = ((data as Message[]) ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at));
    setMessages(list);
    if (document.visibilityState === "visible" && list.some((m) => m.recipient_id === me.id && !m.read_at)) {
      await sb.from("messages").update({ read_at: new Date().toISOString() }).eq("recipient_id", me.id).is("read_at", null);
    }
  }, [me.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("chat", ["messages"], load);

  useLayoutEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const temp: Message = { id: "tmp-" + Date.now(), sender_id: me.id, recipient_id: partner.id, body: text, created_at: new Date().toISOString(), read_at: null };
    setMessages((m) => [...(m ?? []), temp]);
    setBody("");
    const { error } = await getSupabase().from("messages").insert({ sender_id: me.id, recipient_id: partner.id, body: text });
    if (error) {
      setMessages((m) => (m ?? []).filter((x) => x.id !== temp.id));
      setBody(text);
    }
    setSending(false);
    input.current?.focus();
    void load();
  };

  const today = todayISO();
  const yesterday = addDays(today, -1);
  const dayLabel = (k: string) => (k === today ? "Dnes" : k === yesterday ? "Včera" : formatCzDate(k));

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col">
      <div className="flex-1 space-y-1.5 pb-36">
        {messages === null ? (
          <div className="space-y-2 pt-4">
            {[60, 40, 70].map((w, i) => (
              <div key={i} className={`h-10 animate-pulse rounded-2xl bg-sand ${i % 2 ? "ml-auto" : ""}`} style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="pt-16 text-center text-muted">Tady začíná váš chat. Napiš {partner.display_name} první zprávu.</p>
        ) : (
          messages.map((m, i) => {
            const mine = m.sender_id === me.id;
            const k = dayKey(m.created_at);
            const newDay = i === 0 || dayKey(messages[i - 1].created_at) !== k;
            const status = statusByLabel(m.body);
            const lastMine = mine && !messages.slice(i + 1).some((x) => x.sender_id === me.id);
            return (
              <Fragment key={m.id}>
                {newDay && <p className="py-3 text-center text-xs font-semibold text-muted first-letter:uppercase">{dayLabel(k)}</p>}
                {status ? (
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-sm font-semibold">
                      <status.Icon size={16} color={status.color} />
                      {status.label}
                      <span className="text-[11px] font-normal text-muted">{clockTime(m.created_at)}</span>
                    </motion.div>
                  </div>
                ) : (
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <motion.div
                      initial={{ y: 6, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className={`max-w-[80%] rounded-3xl px-3.5 py-2 ${mine ? "rounded-br-md bg-rose text-white" : "rounded-bl-md bg-paper shadow-sm"}`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>
                        {clockTime(m.created_at)}
                        {mine && lastMine && (m.read_at ? <CheckCheck size={12} /> : <Check size={12} />)}
                      </p>
                    </motion.div>
                  </div>
                )}
              </Fragment>
            );
          })
        )}
        <div ref={bottom} />
      </div>

      <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[480px] border-t border-line bg-cream/95 px-3 pb-2 pt-2 backdrop-blur-md">
        {showStatus && (
          <div className="mb-2">
            <QuickStatus compact onSent={() => { setShowStatus(false); void load(); }} />
          </div>
        )}
        <form onSubmit={send} className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowStatus((v) => !v)}
            aria-label="Rychlé info"
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${showStatus ? "bg-rose text-white" : "bg-paper text-rose"}`}
          >
            <Zap size={20} />
          </button>
          <textarea
            ref={input}
            rows={1}
            value={body}
            maxLength={2000}
            aria-label="Zpráva"
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) {
                e.preventDefault();
                void send();
              }
            }}
            className="field max-h-32 min-h-11 resize-none rounded-3xl bg-paper py-2.5"
          />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose text-white disabled:opacity-40" disabled={!body.trim()} aria-label="Odeslat">
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
