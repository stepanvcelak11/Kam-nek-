"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, CalendarDays, House, Mail, MessageCircle, Sun } from "lucide-react";
import { motion } from "framer-motion";
import { useCouple } from "./CoupleProvider";
import { useUnread } from "@/lib/useUnread";

const TABS = [
  { href: "/", label: "Domů", Icon: House },
  { href: "/dnes", label: "Dnes", Icon: Sun },
  { href: "/chat", label: "Chat", Icon: MessageCircle },
  { href: "/kalendar", label: "Kalendář", Icon: CalendarDays },
  { href: "/kapsle", label: "Kapsle", Icon: Mail },
  { href: "/archiv", label: "Archiv", Icon: Archive },
];

export function BottomNav() {
  const path = usePathname();
  const { me } = useCouple();
  const unread = useUnread(me.id);
  return (
    <nav className="pb-nav fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] border-t border-line bg-paper/95 backdrop-blur-md">
      <ul className="flex">
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          const badge = href === "/chat" && unread > 0 && !active ? unread : 0;
          return (
            <li key={href} className="flex-1">
              <Link href={href} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-semibold ${active ? "text-rose" : "text-muted"}`}>
                {active && <motion.span layoutId="nav-dot" className="absolute top-0 h-1 w-8 rounded-b-full bg-rose" />}
                <span className="relative">
                  <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                  {badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-honey px-1 text-[10px] font-bold text-on-accent">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
