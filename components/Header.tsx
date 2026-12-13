"use client";
import Link from "next/link";
import { Phone } from "lucide-react";
import { useCouple } from "./CoupleProvider";
import { Avatar } from "./ui";
import { Pebble } from "./icons";
import { dayNumber, diffDays, endDate, formatCzDate, plural, todayISO, totalDays } from "@/lib/dates";
import { useCallTopicsCount } from "./TopicsDrawer";

export function Header() {
  const { me, setTopicsOpen } = useCouple();
  const today = todayISO();
  const n = dayNumber(today);
  const total = totalDays();
  const left = Math.max(0, diffDays(today, endDate()));
  const title = n < 1 ? `Odjezd za ${1 - n} ${plural(1 - n, "den", "dny", "dní")}` : n > total ? "Jsme zase spolu" : `Den ${n} z ${total}`;
  const sub = n > total ? "Kamínek zůstává na památku" : n < 1 ? "Kamínek je připravený" : `Do setkání ${left} ${plural(left, "den", "dny", "dní")}`;
  const open = useCallTopicsCount();

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-line/60 bg-cream/85 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
        <div className="flex min-w-0 items-center gap-3">
          <Pebble size={38} className="shrink-0 text-rose" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted first-letter:uppercase">{formatCzDate(today)}</p>
            <p className="font-serif text-2xl font-semibold leading-tight">{title}</p>
            <p className="text-sm text-muted">{sub}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTopicsOpen(true)}
            aria-label="Témata k večernímu hovoru"
            className="relative rounded-full bg-paper p-2.5 text-rose shadow-sm"
          >
            <Phone size={20} />
            {open > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-honey px-1 text-[11px] font-bold text-on-accent">
                {open}
              </span>
            )}
          </button>
          <Link href="/profil" aria-label="Profil">
            <Avatar profile={me} size={40} />
          </Link>
        </div>
      </div>
    </header>
  );
}
