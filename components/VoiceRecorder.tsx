"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2 } from "lucide-react";

const MAX_SECONDS = 180;

function pickMime() {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/aac"];
  if (typeof MediaRecorder === "undefined") return "";
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

export type Recording = { blob: Blob; mime: string; ext: string };

/** Nahrávání hlasové zprávy přímo v prohlížeči (MediaRecorder API). */
export function VoiceRecorder({ value, onChange }: { value: Recording | null; onChange: (r: Recording | null) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!value) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(value.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [value]);

  useEffect(() => () => stop(), []);

  const start = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const base = (mr.mimeType || mime || "audio/webm").split(";")[0];
        const ext = base.includes("mp4") ? "m4a" : base.includes("ogg") ? "ogg" : base.includes("aac") ? "aac" : "webm";
        onChange({ blob: new Blob(chunks, { type: base }), mime: base, ext });
      };
      mr.start();
      rec.current = mr;
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("Nepodařilo se spustit mikrofon. Povol prosím přístup k mikrofonu.");
    }
  };

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    rec.current = null;
    setRecording(false);
  }

  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="rounded-2xl border border-line bg-cream p-3">
      {value && url ? (
        <div className="flex items-center gap-2">
          <audio src={url} controls className="h-10 min-w-0 flex-1" />
          <button type="button" onClick={() => onChange(null)} className="p-2 text-muted" aria-label="Smazat nahrávku">
            <Trash2 size={18} />
          </button>
        </div>
      ) : recording ? (
        <button type="button" onClick={stop} className="flex w-full items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-rose text-on-accent">
            <Square size={18} fill="currentColor" />
          </span>
          <span className="flex items-center gap-2 font-semibold">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose" /> Nahrávám {mm}
          </span>
          <span className="ml-auto text-xs text-muted">max 3 min</span>
        </button>
      ) : (
        <button type="button" onClick={start} className="flex w-full items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-rose-soft text-rose">
            <Mic size={20} />
          </span>
          <span className="font-semibold">Nahrát hlasovou zprávu</span>
        </button>
      )}
      {error && <p className="mt-2 text-sm text-rose">{error}</p>}
    </div>
  );
}
