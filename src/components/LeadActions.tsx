"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Action = "enrich" | "score" | "draft";

export function LeadActions({ leadId, compact = false }: { leadId: string; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [message, setMessage] = useState("");

  async function run(action: Action) {
    setBusy(action);
    setMessage("");
    try {
      const res = await fetch(`/api/leads/${leadId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "draft" ? { step: 0, version: "A" } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(`${data.error}: ${data.message}`);
      } else if (action === "enrich") {
        setMessage(`+${data.emailsAdded} contacts, +${data.factsAdded} facts`);
      } else if (action === "score") {
        setMessage(`Score ${data.score}`);
      } else {
        setMessage("Draft created");
      }
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={compact ? "flex flex-wrap items-center gap-1.5" : "space-y-2"}>
      <div className="flex flex-wrap gap-1.5">
        <button
          className="btn-secondary btn-sm"
          onClick={() => run("enrich")}
          disabled={busy !== null}
          title="Fetch the company's public pages and extract contacts and facts"
        >
          {busy === "enrich" ? "Enriching…" : "Enrich"}
        </button>
        <button
          className="btn-secondary btn-sm"
          onClick={() => run("score")}
          disabled={busy !== null}
        >
          {busy === "score" ? "Scoring…" : "Score"}
        </button>
        <button
          className="btn-secondary btn-sm"
          onClick={() => run("draft")}
          disabled={busy !== null}
          title="Create a draft for review (needs a contact and a fact)"
        >
          {busy === "draft" ? "Drafting…" : "Draft"}
        </button>
      </div>
      {message && <p className="text-xs text-slate-500">{message}</p>}
    </div>
  );
}
