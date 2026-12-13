"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ListChecks, Plus, Star, Trash2 } from "lucide-react";
import { CATEGORY_ICONS } from "./icons";
import { getSupabase } from "@/lib/supabase/client";
import { WISH_CATEGORIES } from "@/lib/config";
import type { WishItem } from "@/lib/types";
import { useRealtime } from "@/lib/useRealtime";
import { useCouple } from "./CoupleProvider";
import { ErrorText, errorMessage } from "./ui";

const catOf = (id: string) => WISH_CATEGORIES.find((c) => c.id === id) ?? WISH_CATEGORIES[4];

export function Wishlist() {
  const { me, partner } = useCouple();
  const [items, setItems] = useState<WishItem[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<string>("rande");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await getSupabase().from("wishlist_items").select("*").order("created_at", { ascending: false });
    setItems((data as WishItem[]) ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useRealtime("wishlist", ["wishlist_items"], load);

  const update = async (item: WishItem, patch: Partial<WishItem>) => {
    setItems((all) => all.map((x) => (x.id === item.id ? { ...x, ...patch } : x)));
    await getSupabase().from("wishlist_items").update(patch).eq("id", item.id);
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const { error } = await getSupabase()
      .from("wishlist_items")
      .insert({ title: title.trim(), note: note.trim() || null, category, created_by: me.id });
    if (error) return setError(errorMessage(error));
    setTitle("");
    setNote("");
    setError("");
    setAdding(false);
    void load();
  };

  const visible = items
    .filter((i) => filter === "all" || i.category === filter)
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.priority) - Number(a.priority));
  const doneCount = items.filter((i) => i.done).length;

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <ListChecks size={20} className="text-sage" /> Až budeme spolu
        </h2>
        <button className="btn-soft px-3 py-2 text-sm" onClick={() => setAdding((v) => !v)}>
          <Plus size={16} /> Přidat
        </button>
      </div>
      {items.length > 0 && (
        <p className="-mt-1 mb-3 text-xs text-muted">
          Splněno {doneCount} z {items.length}
        </p>
      )}

      <AnimatePresence>
        {adding && (
          <motion.form
            onSubmit={add}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mb-4 space-y-2 overflow-hidden"
          >
            <input className="field" placeholder="Co spolu podnikneme?" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            <input className="field text-sm" placeholder="Poznámka (nepovinná)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex flex-wrap gap-1.5">
              {WISH_CATEGORIES.map((c) => {
                const I = CATEGORY_ICONS[c.id];
                return (
                  <button type="button" key={c.id} onClick={() => setCategory(c.id)} className={`chip ${category === c.id ? "chip-on" : ""}`}>
                    <I size={14} /> {c.label}
                  </button>
                );
              })}
            </div>
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary w-full" disabled={!title.trim()}>
              Přidat na seznam
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button onClick={() => setFilter("all")} className={`chip shrink-0 ${filter === "all" ? "chip-on" : ""}`}>
          Vše
        </button>
        {WISH_CATEGORIES.map((c) => {
          const I = CATEGORY_ICONS[c.id];
          return (
            <button key={c.id} onClick={() => setFilter(c.id)} className={`chip shrink-0 ${filter === c.id ? "chip-on" : ""}`}>
              <I size={14} /> {c.label}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">Zatím prázdno. Na co se těšíte?</p>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {visible.map((item) => (
              <motion.li
                layout
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -30 }}
                className={`flex items-start gap-3 rounded-2xl border border-line p-3 ${item.done ? "bg-sand/50" : "bg-cream"}`}
              >
                <button
                  onClick={() => update(item, { done: !item.done, done_at: !item.done ? new Date().toISOString() : null })}
                  aria-label={item.done ? "Označit jako nesplněné" : "Označit jako splněné"}
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${item.done ? "border-sage bg-sage text-on-accent" : "border-line bg-paper"}`}
                >
                  {item.done && <Check size={14} strokeWidth={3} />}
                </button>
                <div className={`min-w-0 flex-1 ${item.done ? "opacity-60" : ""}`}>
                  <p className={`flex items-center gap-1.5 font-semibold ${item.done ? "line-through" : ""}`}>
                    <CatIcon id={catOf(item.category).id} /> {item.title}
                  </p>
                  {item.note && <p className="text-sm text-muted">{item.note}</p>}
                  <p className="mt-0.5 text-[11px] text-muted">— {item.created_by === me.id ? "ty" : partner.display_name}</p>
                </div>
                <motion.button whileTap={{ scale: 1.4 }} onClick={() => update(item, { priority: !item.priority })} aria-label="Priorita" className="p-1">
                  <Star size={20} className={item.priority ? "fill-honey text-honey" : "text-line"} />
                </motion.button>
                <button
                  onClick={async () => {
                    if (!window.confirm("Smazat ze seznamu?")) return;
                    setItems((all) => all.filter((x) => x.id !== item.id));
                    await getSupabase().from("wishlist_items").delete().eq("id", item.id);
                  }}
                  aria-label="Smazat"
                  className="p-1 text-muted"
                >
                  <Trash2 size={16} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

function CatIcon({ id }: { id: string }) {
  const I = CATEGORY_ICONS[id] ?? CATEGORY_ICONS.jine;
  return <I size={16} className="shrink-0 text-muted" />;
}
