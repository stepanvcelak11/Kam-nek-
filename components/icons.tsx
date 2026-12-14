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
      <path d="M27.9 24.5 C 28.6 24.2 29.3 23.4 30.0 23.2 C 30.7 23.0 31.2 23.4 32.1 23.3 C 33.0 23.2 34.5 22.4 35.3 22.5 C 36.0 22.6 36.2 23.3 36.7 23.7 C 37.2 24.1 37.8 24.5 38.2 25.0 C 38.7 25.5 39.8 26.0 39.5 26.7 C 39.2 27.4 37.3 28.2 36.6 29.0 C 35.9 29.8 35.8 30.6 35.2 31.3 C 34.6 31.9 33.6 32.4 32.9 32.8 C 32.2 33.3 31.6 33.6 30.9 33.9 C 30.2 34.1 29.5 34.3 28.7 34.3 C 27.9 34.2 27.2 33.8 26.2 33.7 C 25.2 33.7 23.5 34.2 22.7 34.0 C 21.9 33.7 21.8 32.8 21.3 32.3 C 20.8 31.8 19.9 31.5 19.8 31.0 C 19.6 30.4 20.1 29.7 20.4 29.1 C 20.6 28.5 20.9 27.8 21.4 27.3 C 21.9 26.8 22.7 26.3 23.4 25.9 C 24.1 25.4 24.6 24.9 25.4 24.7 C 26.1 24.5 27.1 24.8 27.9 24.5 Z" fill="#fff" opacity=".28" />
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
