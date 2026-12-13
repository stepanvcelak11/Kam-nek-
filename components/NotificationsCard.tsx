"use client";
import { useEffect, useState } from "react";
import { Bell, BellOff, Smartphone } from "lucide-react";
import { currentSubscription, disablePush, enablePush, isStandalone, notifyPartner, pushSupported } from "@/lib/push";
import { useCouple } from "./CoupleProvider";
import { ErrorText, Spinner } from "./ui";

export function NotificationsCard() {
  const { me } = useCouple();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [env, setEnv] = useState({ supported: true, standalone: true, ios: false });

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnv({ supported: pushSupported(), standalone: isStandalone(), ios });
    void currentSubscription().then((s) => setOn(!!s));
  }, []);

  const toggle = async () => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (on) {
        await disablePush();
        setOn(false);
      } else {
        const err = await enablePush(me.id);
        if (err) setError(err);
        else {
          setOn(true);
          setInfo("Hotovo. Upozornění ti přijde, když druhý něco pošle.");
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const needsInstall = env.ios && !env.standalone;

  return (
    <section className="card">
      <h2 className="section-title">
        <Bell size={20} className="text-rose" /> Upozornění
      </h2>
      {needsInstall ? (
        <div className="flex gap-3 rounded-2xl bg-sand p-3 text-sm">
          <Smartphone size={20} className="shrink-0 text-muted" />
          <p>
            Na iPhonu fungují upozornění jen z aplikace na ploše. V Safari dej <b>Sdílet → Přidat na plochu</b>, otevři Kamínek z plochy a
            zapni je tady.
          </p>
        </div>
      ) : !env.supported ? (
        <p className="text-sm text-muted">Tenhle prohlížeč upozornění nepodporuje.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">Fotka dne, odpověď, zpráva v chatu, rychlé info, nová kapsle i nástěnka.</p>
          <button className={on ? "btn-soft w-full" : "btn-primary w-full"} onClick={toggle} disabled={busy || on === null}>
            {busy ? <Spinner /> : on ? (
              <>
                <BellOff size={18} /> Vypnout na tomto telefonu
              </>
            ) : (
              <>
                <Bell size={18} /> Zapnout upozornění
              </>
            )}
          </button>
          {on && (
            <button
              className="btn-ghost mt-1 w-full text-sm"
              onClick={async () => {
                await notifyPartner(`${me.display_name} zkouší upozornění`, "Když tohle vidíš, funguje to.", "/", "test");
                setInfo("Zkušební upozornění odešlo druhému (pokud je má zapnutá).");
              }}
            >
              Poslat zkušební upozornění druhému
            </button>
          )}
        </>
      )}
      {info && <p className="mt-2 text-sm text-sage">{info}</p>}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
