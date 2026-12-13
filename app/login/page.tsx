"use client";
import { useState } from "react";
import { Lock } from "lucide-react";
import { Pebble } from "@/components/icons";
import { motion } from "framer-motion";
import { getSupabase } from "@/lib/supabase/client";
import { ErrorText, Spinner } from "@/components/ui";
import { isConfigured, loginEmail } from "@/lib/config";
import { MissingConfig } from "@/components/CoupleProvider";

export default function LoginPage() {
  if (!isConfigured) return <MissingConfig />;
  return <LoginForm />;
}

function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await getSupabase().auth.signInWithPassword({ email: loginEmail(username), password });
      if (error) throw error;
      window.location.href = "/";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes("Invalid login") ? "Špatné jméno nebo heslo." : msg);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center px-6">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-center">
        <div className="mx-auto mb-5 grid h-24 w-24 place-items-center rounded-[2rem] bg-paper shadow-sm">
          <Pebble size={64} className="text-rose" />
        </div>
        <h1 className="font-serif text-4xl font-semibold">Kamínek</h1>
        <p className="mt-2 text-muted">Malý kamínek v kapse, dokud nejsme zase spolu.</p>
      </motion.div>

      <form onSubmit={submit} className="card mt-10 space-y-4 p-5">
        <div>
          <label className="label" htmlFor="username">Jméno</label>
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className="field"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Heslo</label>
          <input id="password" type="password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full py-3.5" disabled={busy}>
          {busy ? <Spinner /> : "Přihlásit se"}
        </button>
      </form>
      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <Lock size={12} /> Soukromá aplikace jen pro nás dva
      </p>
    </div>
  );
}
