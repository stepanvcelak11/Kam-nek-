"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { setPeriod } from "@/lib/dates";
import { DEFAULT_END_DATE, DEFAULT_START_DATE, isConfigured } from "@/lib/config";

type Score = { me: number; partner: number };

export type Period = { start: string; end: string };

type Ctx = {
  user: User;
  period: Period;
  savePeriod: (p: Period) => Promise<string | null>;
  me: Profile;
  partner: Profile;
  score: Score;
  refreshScore: () => Promise<void>;
  refreshProfiles: () => Promise<void>;
  topicsOpen: boolean;
  setTopicsOpen: (v: boolean) => void;
  showWelcome: () => void;
  welcomeRequest: number;
};

const CoupleCtx = createContext<Ctx | null>(null);

export function useCouple() {
  const c = useContext(CoupleCtx);
  if (!c) throw new Error("useCouple mimo CoupleProvider");
  return c;
}

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "unlinked"; me: Profile | null }
  | { status: "ready"; user: User; me: Profile; partner: Profile };

export function CoupleProvider({ children }: { children: ReactNode }) {
  if (!isConfigured) return <MissingConfig />;
  return <CoupleProviderInner>{children}</CoupleProviderInner>;
}

export function MissingConfig() {
  return (
    <Center>
      <p className="font-serif text-xl">Aplikace ještě není připojená k Supabase</p>
      <p className="text-sm text-muted">
        Ve Vercelu otevři projekt → <b>Settings → Environment Variables</b>, přidej <code>NEXT_PUBLIC_SUPABASE_URL</code> a{" "}
        <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> a pak dej v <b>Deployments</b> u posledního nasazení <b>Redeploy</b>.
      </p>
    </Center>
  );
}

function CoupleProviderInner({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [score, setScore] = useState<Score>({ me: 0, partner: 0 });
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [welcomeRequest, setWelcomeRequest] = useState(0);
  const [period, setPeriodState] = useState<Period>({ start: DEFAULT_START_DATE, end: DEFAULT_END_DATE });

  // Období musí být nastavené dřív, než se vykreslí obrazovky (výpočty dne, odpočtu, otázky)
  setPeriod(period.start, period.end);

  const loadPeriod = useCallback(async () => {
    const { data } = await getSupabase().from("app_settings").select("start_date,end_date").eq("id", 1).maybeSingle();
    if (data) setPeriodState({ start: data.start_date as string, end: data.end_date as string });
  }, []);

  const savePeriod = useCallback(async (p: Period) => {
    const sb = getSupabase();
    const {
      data: { user },
    } = await sb.auth.getUser();
    const { error } = await sb
      .from("app_settings")
      .update({ start_date: p.start, end_date: p.end, updated_by: user?.id, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) return error.message;
    setPeriodState(p);
    return null;
  }, []);

  const load = useCallback(async () => {
    try {
      const sb = getSupabase();
      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) {
        window.location.href = "/login";
        return;
      }
      const { data: profiles, error } = await sb.from("profiles").select("*");
      if (error) throw error;
      const me = (profiles as Profile[]).find((p) => p.id === user.id) ?? null;
      const partner = (profiles as Profile[]).find((p) => p.id === me?.partner_id) ?? null;
      if (!me || !partner) {
        setState({ status: "unlinked", me });
        return;
      }
      setState({ status: "ready", user, me, partner });
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const refreshScore = useCallback(async () => {
    const sb = getSupabase();
    const { data } = await sb.rpc("scoreboard");
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!data || !user) return;
    const rows = data as { user_id: string; points: number }[];
    setScore({
      me: Number(rows.find((r) => r.user_id === user.id)?.points ?? 0),
      partner: Number(rows.find((r) => r.user_id !== user.id)?.points ?? 0),
    });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPeriod().then(load);
    void refreshScore();
  }, [load, loadPeriod, refreshScore]);

  useRealtime("score", ["guess_ratings"], refreshScore);
  useRealtime("settings", ["app_settings"], loadPeriod);

  if (state.status === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center text-muted">
        <span className="animate-pulse font-serif text-2xl">♥</span>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <Center>
        <p className="font-serif text-xl">Něco se pokazilo</p>
        <p className="text-sm text-muted">{state.message}</p>
        <button className="btn-primary" onClick={() => location.reload()}>
          Zkusit znovu
        </button>
      </Center>
    );
  }
  if (state.status === "unlinked") {
    return (
      <Center>
        <p className="font-serif text-xl">Účet ještě není propojený 🔗</p>
        <p className="text-sm text-muted">
          V Supabase SQL editoru spusť příkaz <code>select public.setup_couple(…)</code> z návodu a pak stránku obnov.
        </p>
        <button
          className="btn-soft"
          onClick={async () => {
            await getSupabase().auth.signOut();
            location.href = "/login";
          }}
        >
          Odhlásit se
        </button>
      </Center>
    );
  }

  return (
    <CoupleCtx.Provider
      value={{
        user: state.user,
        period,
        savePeriod,
        me: state.me,
        partner: state.partner,
        score,
        refreshScore,
        refreshProfiles: load,
        topicsOpen,
        setTopicsOpen,
        showWelcome: () => setWelcomeRequest((n) => n + 1),
        welcomeRequest,
      }}
    >
      {children}
    </CoupleCtx.Provider>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">{children}</div>;
}
