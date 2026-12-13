"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { STATUSES, type StatusKey } from "@/lib/statuses";
import { useCouple } from "./CoupleProvider";
import { notifyPartner } from "@/lib/push";

/** Rychlé info jedním ťuknutím: nastaví stav na nástěnce a pošle ho do chatu. */
export function useSendStatus() {
  const { me, partner } = useCouple();
  return async (key: StatusKey) => {
    const s = STATUSES.find((x) => x.key === key)!;
    const sb = getSupabase();
    const now = new Date().toISOString();
    await Promise.all([
      sb.from("boards").upsert({ user_id: me.id, status: key, status_at: now }, { onConflict: "user_id" }),
      sb.from("messages").insert({ sender_id: me.id, recipient_id: partner.id, body: s.label }),
    ]);
    void notifyPartner(me.display_name, s.label, "/", "status");
  };
}

export function QuickStatus({ current, onSent, compact = false }: { current?: string | null; onSent?: () => void; compact?: boolean }) {
  const send = useSendStatus();
  const [sent, setSent] = useState<StatusKey | null>(null);

  return (
    <div className={compact ? "flex gap-1.5 overflow-x-auto pb-1" : "grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2"}>
      {STATUSES.map(({ key, label, Icon, color }) => {
        const on = sent === key || (!sent && current === key);
        return (
          <motion.button
            key={key}
            whileTap={{ scale: 0.94 }}
            onClick={async () => {
              setSent(key);
              await send(key);
              onSent?.();
              setTimeout(() => setSent(null), 2000);
            }}
            className={`flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
              on ? "border-rose bg-rose-soft" : "border-line bg-paper"
            }`}
          >
            {sent === key ? <Check size={18} className="shrink-0 text-rose" /> : <Icon size={18} color={color} className="shrink-0" />}
            <span className={compact ? "whitespace-nowrap" : "leading-tight"}>{label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
