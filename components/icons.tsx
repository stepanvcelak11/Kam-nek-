import {
  CloudRain,
  Flame,
  Heart,
  Laugh,
  Mountain,
  Sofa,
  Sparkles,
  Star,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/** Logo Kamínku: tři naskládané oblázky. */
export function Pebble({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M8 34 C 7 25 15 19 26 18.5 C 35 18 46 18.5 52 24 C 58 29 57 38 52 43 C 47 47.5 37 48 28 47.5 C 18 47 9 43 8 34 Z" fill="currentColor" opacity=".5" />
      <path d="M8.6 38 C 18 42 40 43 56 37 C 55 40 54 41.5 52 43 C 47 47.5 37 48 28 47.5 C 18 47 10 43 8.6 38 Z" fill="currentColor" opacity=".35" />
      <path d="M16 27 C 18 22.5 26 21.5 32 22 C 38 22.5 42 24.5 41 28 C 40 31.5 32 33 25 32.5 C 19 32 15 30.5 16 27 Z" fill="#fff" opacity=".35" />
    </svg>
  );
}

/** Reakce na fotku – v databázi zůstávají původní hodnoty, zobrazují se jako ikony. */
export const REACTION_ICONS: Record<string, { Icon: LucideIcon; label: string; color: string }> = {
  "❤️": { Icon: Heart, label: "Miluju", color: "#d0584a" },
  "😂": { Icon: Laugh, label: "Směju se", color: "#d99a32" },
  "🥺": { Icon: CloudRain, label: "Stýská se mi", color: "#4f7fa3" },
  "🔥": { Icon: Flame, label: "Pecka", color: "#e0662f" },
};

export function ReactionIcon({ value, size = 18 }: { value: string; size?: number }) {
  const r = REACTION_ICONS[value];
  if (!r) return null;
  return <r.Icon size={size} color={r.color} fill={value === "❤️" ? r.color : "none"} strokeWidth={2.2} aria-label={r.label} />;
}

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  jidlo: UtensilsCrossed,
  vylet: Mountain,
  rande: Ticket,
  doma: Sofa,
  jine: Star,
};

export { Sparkles };
