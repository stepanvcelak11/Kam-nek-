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
      <path d="M10 36 C 9 29 15 24 25 23 C 32 22 38 22 44 23.5 C 51 25 55 30 54 35 C 53 40.5 48 44 39 45 C 32 45.6 24 45.4 19 43.5 C 14 42 10.5 39.5 10 36 Z" fill="currentColor" opacity=".55" />
      <path d="M8 47 L 11 38 L 13 47 Z M 14 47 L 18 39.5 L 19 47 Z M 44 47 L 48 39 L 49 47 Z M 50 47 L 55 37 L 55 47 Z M 25 47 L 27 42 L 29 47 Z M 36 47 L 39 41.5 L 40 47 Z" fill="#6f9a62" />
      <path d="M6 47 H 58" stroke="#6f9a62" strokeWidth="2" strokeLinecap="round" />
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
