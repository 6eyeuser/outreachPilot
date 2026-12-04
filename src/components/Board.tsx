"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { STAGE_LABELS, STAGES, type Stage } from "@/lib/stages";

type Card = {
  id: string;
  company_name: string;
  domain: string;
  industry: string | null;
  fit_score: number | null;
  stage: Stage;
};

const COLUMNS: Stage[] = ["new", "contacted", "replied", "meeting", "won", "lost"];

export function Board({ cards }: { cards: Card[] }) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<Stage | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function move(id: string, to: Stage) {
    const card = cards.find((c) => c.id === id);
    if (!card || card.stage === to) return;
    setError("");
    setBusyId(id);
    try {
      const res = await fetch(`/api/leads/${id}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to }),
      });
      const data = await res.json();
      if (!res.ok) setError(`${data.error}: ${data.message}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusyId(null);
      setDragId(null);
      setHover(null);
    }
  }

  return (
    <div className="relative">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {COLUMNS.map((stage) => {
          const items = cards.filter((c) => c.stage === stage);
          return (
            <section
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setHover(stage);
              }}
              onDragLeave={() => setHover((h) => (h === stage ? null : h))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId) move(dragId, stage);
              }}
              className={`rounded-xl border p-2 transition ${
                hover === stage
                  ? "border-slate-400 bg-slate-100"
                  : "border-slate-200 bg-slate-50/70"
              }`}
            >
              <header className="flex items-center justify-between px-1 pb-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {STAGE_LABELS[stage]}
                </h2>
                <span className="font-mono text-[11px] text-slate-400">{items.length}</span>
              </header>

              <div className="space-y-2">
                {items.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-2 py-4 text-center text-[11px] text-slate-400">
                    Empty
                  </p>
                )}
                {items.map((card) => (
                  <article
                    key={card.id}
                    draggable
                    onDragStart={() => setDragId(card.id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setHover(null);
                    }}
                    className={`cursor-grab rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm active:cursor-grabbing ${
                      dragId === card.id ? "opacity-50" : ""
                    } ${busyId === card.id ? "animate-pulse" : ""}`}
                  >
                    <Link
                      href={`/leads/${card.id}`}
                      className="block text-xs font-medium text-slate-900 hover:underline"
                    >
                      {card.company_name}
                    </Link>
                    <div className="mt-0.5 text-[11px] text-slate-500">{card.domain}</div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-slate-500">
                        {card.fit_score === null ? "—" : `${card.fit_score}/100`}
                      </span>
                      {card.industry && (
                        <span className="truncate text-[10px] uppercase tracking-wide text-slate-400">
                          {card.industry}
                        </span>
                      )}
                    </div>
                    <select
                      aria-label={`Move ${card.company_name}`}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) move(card.id, e.target.value as Stage);
                        e.target.value = "";
                      }}
                      className="mt-1.5 w-full rounded border border-slate-200 bg-white px-1 py-1 text-[11px] text-slate-600"
                    >
                      <option value="">Move to…</option>
                      {STAGES.filter((s) => s !== card.stage).map((s) => (
                        <option key={s} value={s}>
                          {STAGE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {error && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs text-rose-700 shadow-lg"
        >
          {error}
          <button className="ml-3 text-slate-400 hover:text-slate-700" onClick={() => setError("")}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
