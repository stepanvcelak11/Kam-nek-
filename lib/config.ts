// Veřejné údaje projektu (posílají se do prohlížeče, nejsou tajné). Proměnné prostředí je mohou přepsat.
const DEFAULT_SUPABASE_URL = "https://mnwtyhwmpuhfmgwbucpr.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_JyurQx1_pZa3mfYngxQCkQ_fQLrMT9N";

function cleanUrl(v: string | undefined) {
  const u = (v ?? "").trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u) ? u : null;
}
function cleanKey(v: string | undefined) {
  const k = (v ?? "").trim();
  return /^(sb_publishable_|eyJ)[A-Za-z0-9._-]+$/.test(k) ? k : null;
}

// Neplatné hodnoty z prostředí (např. překlep ve Vercelu) se ignorují
export const SUPABASE_URL = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? DEFAULT_SUPABASE_URL;
export const SUPABASE_ANON_KEY = cleanKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ?? DEFAULT_SUPABASE_KEY;
/** Výchozí období – použije se, dokud si ho nenastavíte v aplikaci (Profil → Období odloučení). */
export const DEFAULT_START_DATE = process.env.NEXT_PUBLIC_START_DATE || "2027-01-01";
export const DEFAULT_END_DATE = process.env.NEXT_PUBLIC_END_DATE || "2027-06-30";
export const TIMEZONE = process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Prague";

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const REACTIONS = ["❤️", "😂", "🥺", "🔥"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const WISH_CATEGORIES = [
  { id: "jidlo", label: "Jídlo", emoji: "🍝" },
  { id: "vylet", label: "Výlet", emoji: "🏔️" },
  { id: "rande", label: "Rande", emoji: "🌹" },
  { id: "doma", label: "Doma", emoji: "🛋️" },
  { id: "jine", label: "Jiné", emoji: "✨" },
] as const;

export const MOOD_LABELS = [
  "Otevři, až budeš mít blbý den",
  "Otevři, až se ti bude stýskat",
  "Otevři, až budeš potřebovat zvednout náladu",
  "Otevři, až nebudeš moct usnout",
  "Otevři, až budeš mít důvod slavit",
];

/** Přihlašovací jméno → technický e-mail (musí sedět s public.login_email() v SQL). */
export function loginSlug(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}
export function loginEmail(username: string) {
  const u = username.trim().toLowerCase();
  return u.includes("@") ? u : `${loginSlug(u)}@nadalku.app`;
}
