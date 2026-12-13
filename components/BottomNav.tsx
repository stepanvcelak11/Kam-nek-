"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, Sun, Mail } from "lucide-react";
import { motion } from "framer-motion";

const TABS = [
  { href: "/", label: "Dnes", Icon: Sun },
  { href: "/kapsle", label: "Kapsle", Icon: Mail },
  { href: "/archiv", label: "Archiv", Icon: Archive },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[480px] border-t border-line bg-paper/95 backdrop-blur-md">
      <ul className="flex">
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold ${active ? "text-rose" : "text-muted"}`}>
                {active && <motion.span layoutId="nav-dot" className="absolute top-0 h-1 w-8 rounded-b-full bg-rose" />}
                <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
