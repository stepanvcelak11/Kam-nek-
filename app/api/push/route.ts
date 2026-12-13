import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";

/** Klient Supabase jménem přihlášeného uživatele (podle jeho tokenu). */
function clientFor(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** GET → veřejný klíč pro odběr upozornění (při prvním použití ho vygeneruje). */
export async function GET(req: Request) {
  const sb = clientFor(req);
  if (!sb) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { data: existing } = await sb.rpc("vapid_public");
  if (existing) return Response.json({ publicKey: existing });
  const keys = webpush.generateVAPIDKeys();
  const { data, error } = await sb.rpc("init_vapid", { p_public: keys.publicKey, p_private: keys.privateKey });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ publicKey: data });
}

/** POST {title, body, url, tag} → pošle upozornění partnerovi. */
export async function POST(req: Request) {
  const sb = clientFor(req);
  if (!sb) return Response.json({ error: "unauthorized" }, { status: 401 });
  const payload = (await req.json().catch(() => ({}))) as { title?: string; body?: string; url?: string; tag?: string };
  const { data: targets, error } = await sb.rpc("push_targets");
  if (error) return Response.json({ error: error.message }, { status: 400 });
  const list = (targets ?? []) as { endpoint: string; p256dh: string; auth: string; vapid_public: string; vapid_private: string }[];
  if (!list.length || !list[0].vapid_private) return Response.json({ sent: 0 });

  webpush.setVapidDetails("mailto:kaminek@example.com", list[0].vapid_public, list[0].vapid_private);
  const message = JSON.stringify({
    title: String(payload.title ?? "Kamínek").slice(0, 80),
    body: String(payload.body ?? "").slice(0, 180),
    url: String(payload.url ?? "/"),
    tag: String(payload.tag ?? "kaminek"),
  });

  let sent = 0;
  await Promise.all(
    list.map(async (t) => {
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, message, { TTL: 60 * 60 * 12 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.rpc("drop_push", { p_endpoint: t.endpoint });
      }
    }),
  );
  return Response.json({ sent });
}
