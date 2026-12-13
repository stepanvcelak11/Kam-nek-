"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { HeartHandshake } from "lucide-react";
import { addDays, diffDays, formatCzDate, plural, todayISO, endDate, startDate, totalDays } from "@/lib/dates";

function countWeekends(from: string, to: string) {
  let n = 0;
  for (let d = from; d < to; d = addDays(d, 1)) {
    if (new Date(d + "T00:00:00Z").getUTCDay() === 6) n++;
  }
  return n;
}

export function Countdown() {
  const today = todayISO();
  const left = Math.max(0, diffDays(today, endDate()));
  const done = Math.min(totalDays(), Math.max(0, diffDays(startDate(), today)));
  const pct = Math.round((done / totalDays()) * 100);

  const metrics = [
    { value: left, label: plural(left, "den do setkání", "dny do setkání", "dní do setkání") },
    { value: countWeekends(today, endDate()), label: "víkendů bez sebe" },
    { value: Math.ceil(left / 7), label: plural(Math.ceil(left / 7), "týden", "týdny", "týdnů") },
    { value: left, label: "snídaní, které nesníme spolu 🥐" },
    { value: left * 2, label: "káv, co si dáme každý zvlášť ☕" },
    { value: left, label: "usínání bez objetí 🌙" },
    { value: left * 24, label: "hodin (ale kdo to počítá)" },
    { value: Math.round((left * 24 * 60) / 45), label: "epizod seriálu po 45 min 📺" },
  ];
  const [i, setI] = useState(0);
  const m = metrics[i];

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start justify-between">
        <h2 className="section-title">
          <HeartHandshake size={20} className="text-rose" /> Do setkání
        </h2>
        <span className="text-xs text-muted">{formatCzDate(endDate(), { weekday: undefined, year: "numeric" })}</span>
      </div>

      <button onClick={() => setI((i + 1) % metrics.length)} className="w-full text-left" aria-label="Přepnout metriku">
        <motion.div key={i} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <span className="font-serif text-5xl font-semibold text-rose">{m.value.toLocaleString("cs-CZ")}</span>
          <span className="ml-2 text-muted">{m.label}</span>
        </motion.div>
        <p className="mt-1 text-[11px] text-muted">ťukni pro jinou metriku</p>
      </button>

      <div className="mt-4">
        <div className="h-3 overflow-hidden rounded-full bg-sand">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-honey to-rose"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-muted">
          <span>Za námi {pct} %</span>
          <span>
            {done} / {totalDays()} {plural(totalDays(), "den", "dny", "dní")}
          </span>
        </div>
      </div>
    </section>
  );
}
