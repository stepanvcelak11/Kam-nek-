"use client";
import imageCompression from "browser-image-compression";
import { getSupabase } from "@/lib/supabase/client";

export type Bucket = "daily-photos" | "voice-capsules";

/** Zmenší fotku na straně klienta (cca do 400 kB, max 1600 px) a převede na JPEG. */
export async function compressImage(file: File, maxSizeMB = 0.4, maxPx = 1600): Promise<File> {
  try {
    return await imageCompression(file, {
      maxSizeMB,
      maxWidthOrHeight: maxPx,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.82,
    });
  } catch {
    return file;
  }
}

export function randomId() {
  return crypto.randomUUID().slice(0, 8);
}

export async function uploadFile(bucket: Bucket, path: string, file: Blob, contentType: string) {
  const { error } = await getSupabase().storage.from(bucket).upload(path, file, {
    contentType,
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) throw error;
  return path;
}

// Jednoduchá cache podepsaných URL (platí 1 hodinu, obnovujeme po 50 min)
const cache = new Map<string, { url: string; exp: number }>();
const TTL = 3600;

export async function signedUrls(bucket: Bucket, paths: (string | null | undefined)[]) {
  const now = Date.now();
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const missing = wanted.filter((p) => {
    const c = cache.get(bucket + p);
    return !c || c.exp < now;
  });
  if (missing.length) {
    const { data } = await getSupabase().storage.from(bucket).createSignedUrls(missing, TTL);
    data?.forEach((d) => {
      if (d.signedUrl && d.path) cache.set(bucket + d.path, { url: d.signedUrl, exp: now + 50 * 60_000 });
    });
  }
  const out: Record<string, string> = {};
  wanted.forEach((p) => {
    const c = cache.get(bucket + p);
    if (c) out[p] = c.url;
  });
  return out;
}

export async function signedUrl(bucket: Bucket, path: string | null | undefined) {
  if (!path) return null;
  return (await signedUrls(bucket, [path]))[path] ?? null;
}
