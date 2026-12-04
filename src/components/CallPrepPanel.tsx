"use client";

import { useState } from "react";

type Prep = {
  summary: string;
  likely_needs: string[];
  likely_objections: { objection: string; honest_response: string }[];
  questions_to_ask: string[];
};

export function CallPrepPanel({ leadId, configured }: { leadId: string; configured: boolean }) {
  const [prep, setPrep] = useState<Prep | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/leads/${leadId}/callprep`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(`${data.error}: ${data.message}`);
      setPrep(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!configured && (
        <p className="mb-2 text-xs text-slate-500">
          Needs XAI_API_KEY + GROK_MODEL. It only uses stored facts, never new scraping.
        </p>
      )}
      <button className="btn-secondary btn-sm" onClick={generate} disabled={busy}>
        {busy ? "Preparing…" : prep ? "Regenerate call prep" : "Generate call prep"}
      </button>
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}

      {prep && (
        <div className="mt-3 space-y-3 text-sm">
          <p className="leading-6 text-slate-700">{prep.summary}</p>
          <Block title="Likely needs" items={prep.likely_needs} />
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Objections and honest responses
            </h4>
            <ul className="mt-1 space-y-2">
              {prep.likely_objections?.map((o, i) => (
                <li key={i} className="rounded-md border border-slate-200 p-2">
                  <div className="text-xs font-semibold text-slate-800">{o.objection}</div>
                  <div className="mt-1 text-xs text-slate-600">{o.honest_response}</div>
                </li>
              ))}
            </ul>
          </div>
          <Block title="Questions to ask" items={prep.questions_to_ask} />
        </div>
      )}
    </div>
  );
}

function Block({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
