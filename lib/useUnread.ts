"use client";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useRealtime } from "@/lib/useRealtime";
import { setAppBadge } from "@/lib/push";

/** Počet nepřečtených zpráv v chatu. */
export function useUnread(meId: string) {
  const [count, setCount] = useState(0);
  const load = useCallback(async () => {
    const { count } = await getSupabase()
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", meId)
      .is("read_at", null);
    setCount(count ?? 0);
    setAppBadge(count ?? 0);
  }, [meId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("unread", ["messages"], load);
  return count;
}
