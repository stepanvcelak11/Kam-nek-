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
      <ellipse cx="32" cy="51" rx="23" ry="3" fill="currentColor" opacity=".25" />
      <path d="M9 43 C 7 36 11 27 20 23 C 26 20 32 19 38 20 C 46 22 52 27 53 35 C 54 41 51 47 44 48.5 C 38 49.5 25 50 18 49 C 13 48 10 46 9 43 Z" fill="currentColor" opacity=".55" />
      <path d="M32 43 C 28 40.3 25.5 38 25.5 35.2 C 25.5 33.2 27 31.7 28.9 31.7 C 30.2 31.7 31.3 32.3 32 33.4 C 32.7 32.3 33.8 31.7 35.1 31.7 C 37 31.7 38.5 33.2 38.5 35.2 C 38.5 38 36 40.3 32 43 Z" fill="#d99a32" />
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
