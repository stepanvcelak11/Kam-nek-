"use client";
import { useState } from "react";
import { Heart } from "lucide-react";
import { motion } from "framer-motion";
import { getSupabase } from "@/lib/supabase/client";
import { ErrorText, Spinner } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      sessionStorage.removeItem("welcome-seen");
      window.location.href = "/";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes("Invalid login") ? "Špatný e-mail nebo heslo." : msg);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center px-6">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-center">
        <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-[1.75rem] bg-rose-soft">
          <Heart className="fill-rose text-rose" size={36} />
        </div>
        <h1 className="font-serif text-4xl font-semibold">Na dálku</h1>
        <p className="mt-2 text-muted">Naše místo, dokud nejsme zase spolu.</p>
      </motion.div>

      <form onSubmit={submit} className="card mt-10 space-y-4 p-5">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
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
      <p className="mt-6 text-center text-xs text-muted">Soukromá aplikace jen pro nás dva 🔒</p>
    </div>
  );
}
