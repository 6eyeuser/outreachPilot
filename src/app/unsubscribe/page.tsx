"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={<main className="mx-auto max-w-md px-4 py-16 text-sm text-slate-500">Loading…</main>}
    >
      <Unsubscribe />
    </Suspense>
  );
}

function Unsubscribe() {
  const sp = useSearchParams();
  const email = sp.get("e") ?? "";
  const sig = sp.get("s") ?? "";
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function confirm() {
    setState("working");
    setError("");
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ e: email, s: sig }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "Could not unsubscribe");
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unsubscribe");
      setState("error");
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-xl font-semibold tracking-tight">Opt out</h1>

      {!email || !sig ? (
        <p className="mt-3 text-sm text-slate-600">
          This link is incomplete. Use the opt-out link at the bottom of the email you received.
        </p>
      ) : state === "done" ? (
        <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          You're unsubscribed. You won't hear from us again.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-600">
            Stop all emails to <span className="font-medium text-slate-900">{email}</span>?
          </p>
          <button
            className="btn-primary mt-4"
            onClick={confirm}
            disabled={state === "working"}
          >
            {state === "working" ? "Confirming…" : "Confirm opt-out"}
          </button>
          {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </>
      )}
    </main>
  );
}
