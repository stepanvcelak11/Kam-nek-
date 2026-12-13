"use client";
import Link from "next/link";
import { MessageCircleHeart } from "lucide-react";
import { useCouple } from "./CoupleProvider";
import { Avatar } from "./ui";
import { dayNumber, formatCzDate, todayISO, totalDays } from "@/lib/dates";
import { useCallTopicsCount } from "./TopicsDrawer";

export function Header() {
  const { me, partner, score, setTopicsOpen } = useCouple();
  const today = todayISO();
  const n = dayNumber(today);
  const dayLabel =
    n < 1 ? `Odjezd za ${1 - n} ${1 - n === 1 ? "den" : 1 - n < 5 ? "dny" : "dní"}` : n > totalDays() ? "Jsme zase spolu 💛" : `Den ${n} z ${totalDays()}`;
  const open = useCallTopicsCount();

  return (
    <header className="pt-safe sticky top-0 z-30 bg-cream/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted first-letter:uppercase">{formatCzDate(today)}</p>
          <p className="font-serif text-2xl font-semibold leading-tight">{dayLabel}</p>
          <p className="mt-0.5 text-sm text-muted">
            Skóre: Ty <b className="text-ink">{score.me}</b> : <b className="text-ink">{score.partner}</b> {partner.display_name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTopicsOpen(true)}
            aria-label="Témata k večernímu hovoru"
            className="relative rounded-full bg-paper p-2.5 text-rose shadow-sm"
          >
            <MessageCircleHeart size={22} />
            {open > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-white">
                {open}
              </span>
            )}
          </button>
          <Link href="/profil" aria-label="Profil">
            <Avatar profile={me} size={42} />
          </Link>
        </div>
      </div>
    </header>
  );
}
