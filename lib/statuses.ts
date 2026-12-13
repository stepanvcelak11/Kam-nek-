import { Briefcase, Clock, House, Moon, Phone, Plane, ShieldCheck, Sparkles, Sun, type LucideIcon } from "lucide-react";

export type StatusKey = "ok" | "busy" | "work" | "travel" | "home" | "sleep" | "morning" | "call" | "thinking";

export const STATUSES: { key: StatusKey; label: string; Icon: LucideIcon; color: string }[] = [
  { key: "ok", label: "Jsem v pořádku", Icon: ShieldCheck, color: "#6f9a62" },
  { key: "busy", label: "Teď nemám čas, ozvu se", Icon: Clock, color: "#d99a32" },
  { key: "work", label: "Jsem v práci", Icon: Briefcase, color: "#4f7fa3" },
  { key: "travel", label: "Jsem na cestě", Icon: Plane, color: "#4f7fa3" },
  { key: "home", label: "Jsem doma", Icon: House, color: "#2c6e62" },
  { key: "morning", label: "Dobré ráno", Icon: Sun, color: "#d99a32" },
  { key: "sleep", label: "Jdu spát", Icon: Moon, color: "#5b5f8f" },
  { key: "call", label: "Můžeš zavolat?", Icon: Phone, color: "#2c6e62" },
  { key: "thinking", label: "Myslím na tebe", Icon: Sparkles, color: "#d0584a" },
];

export const statusByKey = (k: string | null | undefined) => STATUSES.find((s) => s.key === k) ?? null;
export const statusByLabel = (label: string) => STATUSES.find((s) => s.label === label) ?? null;
