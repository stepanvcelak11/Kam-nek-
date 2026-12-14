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
      <path d="M28.7 25.9 C 28.8 26.0 28.6 25.7 28.9 25.2 C 29.2 24.8 29.7 23.7 30.4 23.2 C 31.1 22.8 32.1 22.7 33.2 22.6 C 34.3 22.5 36.1 22.4 36.9 22.8 C 37.8 23.2 38.4 24.2 38.4 25.0 C 38.4 25.8 37.7 26.8 37.0 27.6 C 36.4 28.5 35.6 29.5 34.6 30.3 C 33.7 31.1 32.3 31.7 31.5 32.4 C 30.8 33.1 30.5 34.1 30.2 34.4 C 29.9 34.8 30.0 34.8 29.9 34.7 C 29.8 34.7 30.0 34.5 29.6 34.2 C 29.2 34.0 28.7 33.6 27.7 33.2 C 26.8 32.8 25.1 32.5 24.0 31.9 C 22.9 31.4 21.9 30.6 21.1 29.9 C 20.3 29.2 19.5 28.5 19.3 27.7 C 19.1 26.9 19.3 25.9 19.8 25.2 C 20.4 24.5 21.6 23.7 22.7 23.5 C 23.8 23.2 25.4 23.6 26.4 23.9 C 27.3 24.2 27.9 24.9 28.3 25.2 C 28.7 25.6 28.6 25.9 28.7 25.9 Z" fill="#fff" opacity=".4" />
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
