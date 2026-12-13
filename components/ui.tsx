"use client";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { signedUrl, type Bucket } from "@/lib/media";
import type { Profile } from "@/lib/types";

/** Spodní panel (drawer) s pozadím. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="pb-safe relative max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[2rem] bg-paper px-5 pt-3"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-semibold">{title}</h2>
              <button aria-label="Zavřít" onClick={onClose} className="rounded-full bg-sand p-2 text-muted">
                <X size={18} />
              </button>
            </div>
            <div className="pb-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Jednoduchý potvrzovací dialog. */
export function Confirm({
  open,
  title,
  text,
  confirmLabel = "Ano",
  cancelLabel = "Ještě ne",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] grid place-items-center p-6">
          <motion.div
            className="absolute inset-0 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.div
            className="card relative w-full max-w-sm p-6 text-center"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
          >
            <p className="font-serif text-lg font-semibold">{title}</p>
            {text && <p className="mt-2 text-sm text-muted">{text}</p>}
            <div className="mt-5 flex gap-2">
              <button className="btn-soft flex-1" onClick={onCancel}>
                {cancelLabel}
              </button>
              <button className="btn-primary flex-1" onClick={onConfirm}>
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Obrázek ze soukromého bucketu přes podepsanou URL. */
export function PrivateImage({
  bucket,
  path,
  alt,
  className,
}: {
  bucket: Bucket;
  path: string | null | undefined;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void signedUrl(bucket, path).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [bucket, path]);
  if (!url) return <div className={`animate-pulse bg-sand ${className ?? ""}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} />;
}

export function Avatar({ profile, size = 36 }: { profile: Profile; size?: number }) {
  const initial = profile.display_name?.trim()?.[0]?.toUpperCase() ?? "?";
  return (
    <div
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-rose-soft font-serif font-semibold text-rose"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {profile.avatar_url ? (
        <PrivateImage bucket="daily-photos" path={profile.avatar_url} alt={profile.display_name} className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="mt-2 rounded-xl bg-rose-soft px-3 py-2 text-sm text-ink">{children}</p>;
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Něco se nepovedlo, zkus to prosím znovu.";
}
