"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Heart, ImagePlus, KeyRound, LogOut, Sparkles, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { compressImage, randomId, uploadFile } from "@/lib/media";
import { formatCzDateTime } from "@/lib/dates";
import type { WelcomeNote } from "@/lib/types";
import { useCouple } from "@/components/CoupleProvider";
import { PeriodEditor } from "@/components/PeriodEditor";
import { Avatar, ErrorText, PrivateImage, Spinner, errorMessage } from "@/components/ui";

export function ProfileScreen() {
  const { me, partner, refreshProfiles, showWelcome, period } = useCouple();
  const [name, setName] = useState(me.display_name);
  const [savingName, setSavingName] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);

  const saveName = async () => {
    if (!name.trim() || name === me.display_name) return;
    setSavingName(true);
    await getSupabase().from("profiles").update({ display_name: name.trim() }).eq("id", me.id);
    setSavingName(false);
    await refreshProfiles();
  };

  const uploadAvatar = async (file: File) => {
    const small = await compressImage(file, 0.15, 400);
    const path = `${me.id}/avatar/${randomId()}.jpg`;
    await uploadFile("daily-photos", path, small, "image/jpeg");
    await getSupabase().from("profiles").update({ avatar_url: path }).eq("id", me.id);
    await refreshProfiles();
  };

  return (
    <div className="space-y-4">
      <section className="card flex items-center gap-4">
        <button onClick={() => avatarInput.current?.click()} className="relative" aria-label="Změnit fotku">
          <Avatar profile={me} size={72} />
          <span className="absolute -bottom-1 -right-1 rounded-full bg-rose p-1.5 text-white">
            <Camera size={14} />
          </span>
        </button>
        <input ref={avatarInput} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
        <div className="min-w-0 flex-1">
          <label className="label">Jméno</label>
          <div className="flex gap-2">
            <input className="field py-2" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <button className="btn-soft px-3 text-sm" onClick={saveName} disabled={savingName || name === me.display_name}>
              {savingName ? <Spinner /> : "Uložit"}
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-xs text-muted">Jsem:</span>
            {(["m", "f"] as const).map((gv) => (
              <button
                key={gv}
                className={`chip px-2.5 py-1 text-xs ${me.gender === gv ? "chip-on" : ""}`}
                onClick={async () => {
                  await getSupabase().from("profiles").update({ gender: gv }).eq("id", me.id);
                  await refreshProfiles();
                }}
              >
                {gv === "m" ? "on" : "ona"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Pár s: {partner.display_name} 💞</p>
        </div>
      </section>

      <WelcomeComposer />

      <PeriodEditor key={`${period.start}-${period.end}`} />

      <PasswordChange />

      <section className="card space-y-2">
        <button className="btn-soft w-full" onClick={showWelcome}>
          <Sparkles size={18} /> Zobrazit uvítání
        </button>
        <button
          className="btn-ghost w-full"
          onClick={async () => {
            await getSupabase().auth.signOut();
            sessionStorage.removeItem("welcome-seen");
            window.location.href = "/login";
          }}
        >
          <LogOut size={18} /> Odhlásit se
        </button>
      </section>
    </div>
  );
}

function WelcomeComposer() {
  const { me, partner } = useCouple();
  const [notes, setNotes] = useState<WelcomeNote[]>([]);
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data } = await getSupabase()
      .from("welcome_notes")
      .select("*")
      .eq("author_id", me.id)
      .order("created_at", { ascending: false })
      .limit(10);
    setNotes((data as WelcomeNote[]) ?? []);
  }, [me.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError("");
    try {
      let photo_path: string | null = null;
      if (photo) {
        const small = await compressImage(photo, 0.5, 1600);
        photo_path = await uploadFile("daily-photos", `${me.id}/welcome/${randomId()}.jpg`, small, "image/jpeg");
      }
      const { error } = await getSupabase()
        .from("welcome_notes")
        .insert({ author_id: me.id, recipient_id: partner.id, message: message.trim(), photo_path });
      if (error) throw error;
      setMessage("");
      setPhoto(null);
      setSent(true);
      setTimeout(() => setSent(false), 2500);
      void load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2 className="section-title">
        <Heart size={20} className="fill-rose text-rose" /> Uvítací vzkaz
      </h2>
      <p className="-mt-1 mb-3 text-sm text-muted">
        Fotka a vzkaz, které {partner.display_name} uvidí hned po otevření aplikace. Zobrazuje se vždy ten nejnovější.
      </p>
      <form onSubmit={submit} className="space-y-2">
        <textarea className="field resize-none" rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        <div className="flex gap-2">
          <button type="button" className="btn-soft flex-1 truncate text-sm" onClick={() => input.current?.click()}>
            <ImagePlus size={16} /> {photo ? photo.name : "Přidat fotku"}
          </button>
          <button className="btn-primary flex-1 text-sm" disabled={busy || !message.trim()}>
            {busy ? <Spinner /> : sent ? "Odesláno ✓" : "Poslat"}
          </button>
        </div>
        <ErrorText>{error}</ErrorText>
      </form>

      {notes.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Tvoje poslední vzkazy</p>
          {notes.map((n, i) => (
            <div key={n.id} className={`flex gap-3 rounded-2xl p-2.5 ${i === 0 ? "bg-rose-soft/60" : "bg-cream"}`}>
              {n.photo_path && <PrivateImage bucket="daily-photos" path={n.photo_path} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm">{n.message}</p>
                <p className="text-[11px] text-muted">
                  {i === 0 ? "Právě se zobrazuje · " : ""}
                  {formatCzDateTime(n.created_at)}
                </p>
              </div>
              <button
                className="self-start p-1 text-muted"
                aria-label="Smazat vzkaz"
                onClick={async () => {
                  await getSupabase().from("welcome_notes").delete().eq("id", n.id);
                  void load();
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PasswordChange() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) return setError("Heslo musí mít aspoň 6 znaků.");
    setBusy(true);
    setError("");
    const { error } = await getSupabase().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    setPw("");
    setMsg("Heslo změněno ✓");
    setTimeout(() => setMsg(""), 2500);
  };

  return (
    <section className="card">
      <h2 className="section-title">
        <KeyRound size={20} className="text-muted" /> Změna hesla
      </h2>
      <form onSubmit={save} className="flex gap-2">
        <input type="password" autoComplete="new-password" className="field py-2.5" aria-label="Nové heslo" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="btn-soft shrink-0 px-4 text-sm" disabled={busy || !pw}>
          {busy ? <Spinner /> : msg ? "✓" : "Uložit"}
        </button>
      </form>
      {msg && <p className="mt-2 text-sm text-sage">{msg}</p>}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
