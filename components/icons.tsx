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
      <path d="M28.5 24.5 C 29.1 24.5 29.4 24.4 30.1 24.2 C 30.7 24.0 31.6 23.4 32.4 23.3 C 33.2 23.2 33.8 23.5 34.7 23.6 C 35.6 23.8 37.0 23.9 37.6 24.3 C 38.2 24.8 38.6 25.5 38.6 26.2 C 38.6 26.9 38.0 27.6 37.6 28.4 C 37.1 29.1 36.8 29.9 36.1 30.6 C 35.4 31.2 34.1 31.7 33.3 32.2 C 32.5 32.8 32.1 33.6 31.5 33.9 C 30.9 34.2 30.4 34.2 29.9 34.2 C 29.3 34.2 28.9 34.2 28.3 34.1 C 27.6 33.9 26.8 33.8 25.9 33.5 C 24.9 33.3 23.5 33.1 22.6 32.6 C 21.8 32.1 21.3 31.3 20.8 30.7 C 20.3 30.1 19.7 29.6 19.5 28.9 C 19.3 28.3 19.3 27.5 19.6 26.8 C 19.9 26.2 20.6 25.4 21.5 25.0 C 22.3 24.6 23.6 24.5 24.5 24.4 C 25.4 24.4 26.2 24.5 26.8 24.5 C 27.5 24.5 28.0 24.6 28.5 24.5 Z" fill="#fff" opacity=".32" />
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
