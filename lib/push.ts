"use client";
import { getSupabase } from "@/lib/supabase/client";

async function token() {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}

/** Pošle partnerovi upozornění na telefon (tiše selže, když nemá upozornění zapnutá). */
export async function notifyPartner(title: string, body: string, url = "/", tag = "kaminek") {
  try {
    const t = await token();
    if (!t) return;
    await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: JSON.stringify({ title, body, url, tag }),
      keepalive: true,
    });
  } catch {
    /* nevadí */
  }
}

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function isStandalone() {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  );
}

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Zapne upozornění na tomto zařízení. Vrací chybovou hlášku nebo null. */
export async function enablePush(userId: string): Promise<string | null> {
  if (!pushSupported()) return "Tento prohlížeč upozornění neumí. Na iPhonu si nejdřív přidej Kamínek na plochu a otevři ho odtamtud.";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "Upozornění nejsou povolená. Povol je v nastavení telefonu.";
  const t = await token();
  const res = await fetch("/api/push", { headers: { Authorization: `Bearer ${t}` } });
  const { publicKey, error } = (await res.json()) as { publicKey?: string; error?: string };
  if (!publicKey) return error ?? "Nepodařilo se získat klíč.";
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error: dbErr } = await getSupabase()
    .from("push_subscriptions")
    .upsert({ endpoint: j.endpoint, user_id: userId, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
  return dbErr ? dbErr.message : null;
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await getSupabase().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

/** Číslo na ikoně aplikace (kde to systém podporuje). */
export function setAppBadge(n: number) {
  const nav = navigator as unknown as { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (n > 0) void nav.setAppBadge?.(n);
    else void nav.clearAppBadge?.();
  } catch {
    /* nepodporováno */
  }
}
