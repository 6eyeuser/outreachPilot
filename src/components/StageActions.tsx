"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STAGE_LABELS, type Stage } from "@/lib/stages";

export function StageActions({ leadId, stage }: { leadId: string; stage: Stage }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function move(to: Stage) {
    setBusy(to);
    setError("");
    try {
      const res = await fetch(`/api/leads/${leadId}/stage`, {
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
      setBusy(null);
    }
  }

  const moves: Stage[] =
    stage === "new"
      ? ["contacted", "lost", "suppressed"]
      : stage === "contacted"
        ? ["replied", "lost", "suppressed"]
        : stage === "replied"
          ? ["meeting", "contacted", "lost", "suppressed"]
          : stage === "meeting"
            ? ["won", "lost", "suppressed"]
            : stage === "lost"
              ? ["contacted"]
              : [];

  if (!moves.length) {
    return (
      <p className="text-xs text-slate-500">
        {stage === "suppressed" ? "Suppressed leads are terminal." : "No further transitions."}
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {moves.map((to) => (
          <button
            key={to}
            onClick={() => move(to)}
            disabled={busy !== null}
            className={
              to === "suppressed" || to === "lost" ? "btn-danger btn-sm" : "btn-secondary btn-sm"
            }
          >
            {busy === to ? "Moving…" : `→ ${STAGE_LABELS[to]}`}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
