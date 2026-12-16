"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarHeart, Star, User, Users, type LucideIcon } from "lucide-react";
import { getSupabase } from "./supabase/client";
import { addDays, diffDays } from "./dates";
import { useRealtime } from "./useRealtime";
import type { CalEvent, EventKind, Profile } from "./types";

/** Kategorie události z pohledu toho, kdo se dívá. */
export type KindView = { label: string; color: string; Icon: LucideIcon };

export function kindView(e: Pick<CalEvent, "kind" | "created_by">, me: Profile, partner: Profile): KindView {
  if (e.kind === "together") return { label: "Spolu", color: "var(--color-rose)", Icon: Users };
  if (e.kind === "important") return { label: "Důležité", color: "#d0584a", Icon: Star };
  if (e.kind === "me" || e.kind === "partner") {
    // "me" = týká se autora, "partner" = týká se toho druhého
    const aboutId = e.kind === "me" ? e.created_by : e.created_by === me.id ? partner.id : me.id;
    return aboutId === me.id
      ? { label: "Ty", color: "var(--color-honey)", Icon: User }
      : { label: partner.display_name, color: "var(--color-sage)", Icon: User };
  }
  return { label: "Plán", color: "var(--color-muted)", Icon: CalendarHeart };
}

/** Volby pro formulář: komu se událost týká. Uloží se tak, aby to sedělo i druhému. */
export function kindOptions(partner: Profile): { value: EventKind; label: string }[] {
  return [
    { value: "together", label: "Spolu" },
    { value: "me", label: "Já" },
    { value: "partner", label: partner.display_name },
    { value: "important", label: "Důležité" },
    { value: "plan", label: "Jiné" },
  ];
}

export function lastDay(e: CalEvent) {
  return e.end_day && e.end_day > e.day ? e.end_day : e.day;
}

export function coversDay(e: CalEvent, day: string) {
  return e.day <= day && lastDay(e) >= day;
}

export function sortEvents(a: CalEvent, b: CalEvent) {
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  return (a.time ?? "99").localeCompare(b.time ?? "99");
}

export function eventTime(e: CalEvent) {
  return e.time ? e.time.slice(0, 5).replace(/^0/, "") : null;
}

export function rangeLabel(e: CalEvent) {
  const end = lastDay(e);
  if (end === e.day) return null;
  const n = diffDays(e.day, end) + 1;
  return `${n} dní`;
}

/** Všechny události páru (jsou to desítky, ne tisíce – stačí načíst najednou). */
export function useEvents() {
  const [events, setEvents] = useState<CalEvent[] | null>(null);
  const load = useCallback(async () => {
    const from = addDays(new Date().toISOString().slice(0, 10), -400);
    const { data } = await getSupabase().from("events").select("*").gte("day", from).order("day").limit(3000);
    setEvents(((data as CalEvent[]) ?? []).sort(sortEvents));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("events", ["events"], load);
  return { events, reload: load };
}
