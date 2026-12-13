"use client";
import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { diffDays, formatCzDate, plural } from "@/lib/dates";
import { useCouple } from "./CoupleProvider";
import { ErrorText, Spinner } from "./ui";

/** Nastavení období odloučení (od kdy do kdy). Změna platí pro oba. */
export function PeriodEditor() {
  const { period, savePeriod } = useCouple();
  const [start, setStart] = useState(period.start);
  const [end, setEnd] = useState(period.end);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const valid = start && end && end > start;
  const days = valid ? diffDays(start, end) : 0;
  const changed = start !== period.start || end !== period.end;

  const save = async () => {
    if (!valid) return setError("Setkání musí být později než odjezd.");
    setBusy(true);
    setError("");
    const err = await savePeriod({ start, end });
    setBusy(false);
    if (err) return setError(err);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <section className="card">
      <h2 className="section-title">
        <CalendarRange size={20} className="text-rose" /> Období odloučení
      </h2>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <div>
          <label className="label" htmlFor="start">Odjezd</label>
          <input id="start" type="date" className="field w-full min-w-0 px-3" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="end">Setkání</label>
          <input id="end" type="date" className="field w-full min-w-0 px-3" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">
        {valid
          ? `${formatCzDate(start, { weekday: undefined, year: "numeric" })} – ${formatCzDate(end, { weekday: undefined, year: "numeric" })} · ${days} ${plural(days, "den", "dny", "dní")}`
          : "Vyber obě data."}
      </p>
      <p className="mt-1 text-xs text-muted">
        Podle odjezdu se počítá „Den X“ i pořadí otázek. Změna se projeví u vás obou.
      </p>
      <ErrorText>{error}</ErrorText>
      <button className="btn-primary mt-3 w-full" onClick={save} disabled={busy || !changed || !valid}>
        {busy ? <Spinner /> : saved ? "Uloženo" : "Uložit období"}
      </button>
    </section>
  );
}
