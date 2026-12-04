"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Result = {
  campaignId: string;
  found: number;
  added: number;
  duplicates: number;
  mode: "live" | "demo";
};

export function SearchForm() {
  const router = useRouter();
  const [industry, setIndustry] = useState("fintech");
  const [location, setLocation] = useState("Bangalore");
  const [leadType, setLeadType] = useState("hiring_partner");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry, location, leadType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? data.error ?? "Search failed");
      setResult(data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-end">
        <div>
          <label className="label" htmlFor="industry">
            Industry
          </label>
          <input
            id="industry"
            className="input"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder="fintech startups"
            required
            minLength={2}
          />
        </div>
        <div>
          <label className="label" htmlFor="location">
            Location
          </label>
          <input
            id="location"
            className="input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Bangalore"
          />
        </div>
        <div>
          <label className="label" htmlFor="leadType">
            Lead type
          </label>
          <select
            id="leadType"
            className="input"
            value={leadType}
            onChange={(e) => setLeadType(e.target.value)}
          >
            <option value="hiring_partner">Hiring partner</option>
            <option value="corporate_training">Corporate training</option>
            <option value="college">College tie-up</option>
          </select>
        </div>
        <button className="btn-primary h-[38px]" disabled={busy}>
          {busy ? "Finding…" : "Find leads"}
        </button>
      </form>

      {error && (
        <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <Stat label="Found" value={result.found} />
            <Stat label="Added" value={result.added} />
            <Stat label="Duplicates skipped" value={result.duplicates} />
            <span
              className={`chip ${
                result.mode === "live"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-amber-50 text-amber-800 ring-amber-200"
              }`}
            >
              {result.mode === "live" ? "Live search results" : "Demo dataset (no search key)"}
            </span>
          </div>
          <Link
            href="/leads"
            className="mt-3 inline-block text-sm font-medium text-slate-900 underline underline-offset-4"
          >
            Open the leads table →
          </Link>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span className="text-slate-600">
      {label}: <span className="font-mono font-semibold text-slate-900">{value}</span>
    </span>
  );
}
