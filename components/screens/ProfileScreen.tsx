"use client";
import { useRef, useState } from "react";
import { Camera, KeyRound, LogOut } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { compressImage, randomId, uploadFile } from "@/lib/media";
import { useCouple } from "@/components/CoupleProvider";
import { PeriodEditor } from "@/components/PeriodEditor";
import { NotificationsCard } from "@/components/NotificationsCard";
import { Avatar, ErrorText, Spinner, errorMessage } from "@/components/ui";

export function ProfileScreen() {
  const { me, partner, refreshProfiles, period } = useCouple();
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
          <span className="absolute -bottom-1 -right-1 rounded-full bg-rose p-1.5 text-on-accent">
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
          <p className="mt-1 text-xs text-muted">Pár s: {partner.display_name}</p>
        </div>
      </section>

      <NotificationsCard />

      <PeriodEditor key={`${period.start}-${period.end}`} />

      <PasswordChange />

      <section className="card space-y-2">
        <button
          className="btn-ghost w-full"
          onClick={async () => {
            await getSupabase().auth.signOut();
            window.location.href = "/login";
          }}
        >
          <LogOut size={18} /> Odhlásit se
        </button>
      </section>
    </div>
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
    setMsg("Heslo změněno.");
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
          {busy ? <Spinner /> : "Uložit"}
        </button>
      </form>
      {msg && <p className="mt-2 text-sm text-sage">{msg}</p>}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
