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
      <path d="M7 33 L 14 24 L 31 21 L 49 23 L 56 30 L 54 36 L 12 37 Z" fill="currentColor" opacity=".45" />
      <path d="M7 33 L 12 37 L 54 36 L 56 30 L 57 39 L 52 47 L 14 47.5 L 7 41 Z" fill="currentColor" opacity=".75" />
      <path d="M32 45 C 29 42.8 27 41 27 38.8 C 27 37.3 28.1 36.2 29.6 36.2 C 30.6 36.2 31.5 36.7 32 37.6 C 32.5 36.7 33.4 36.2 34.4 36.2 C 35.9 36.2 37 37.3 37 38.8 C 37 41 35 42.8 32 45 Z" fill="none" stroke="#d99a32" strokeWidth="1.6" strokeLinejoin="round" transform="translate(32 42) scale(.8) translate(-32 -40.6)" />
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
