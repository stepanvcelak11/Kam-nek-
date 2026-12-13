"use client";
import { useEffect, useRef } from "react";
import { getSupabase } from "@/lib/supabase/client";

/** Při jakékoliv změně ve vyjmenovaných tabulkách zavolá callback (RLS se respektuje). */
export function useRealtime(name: string, tables: string[], onChange: () => void) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const key = tables.join(",");

  useEffect(() => {
    const sb = getSupabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = () => {
      clearTimeout(timer);
      timer = setTimeout(() => cb.current(), 250);
    };
    let channel = sb.channel(`rt-${name}-${Math.random().toString(36).slice(2)}`);
    key.split(",").forEach((table) => {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, fire);
    });
    channel.subscribe();

    // Po návratu do aplikace (z pozadí) data obnovíme
    const onVisible = () => document.visibilityState === "visible" && fire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void sb.removeChannel(channel);
    };
  }, [name, key]);
}
