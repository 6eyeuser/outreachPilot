"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmailStatusBadge } from "./badges";

export type ReviewEmail = {
  id: string;
  lead_id: string;
  company_name: string;
  domain: string;
  to_email: string;
  contact_role: string | null;
  step: number;
  version: string;
  subject: string;
  body: string;
  status: string;
  error: string | null;
  fact: string | null;
  source_url: string | null;
};

export function EmailCard({ email }: { email: ReviewEmail }) {
  const router = useRouter();
  const [subject, setSubject] = useState(email.subject);
  const [body, setBody] = useState(email.body);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const dirty = subject !== email.subject || body !== email.body;

  async function call(url: string, method: string, data?: object) {
    setBusy(url);
    setMessage("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: data ? JSON.stringify(data) : undefined,
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(`${json.error}: ${json.message}`);
      } else {
        setMessage(
          method === "POST" ? "Sent." : data && (data as any).action === "approve" ? "Approved." : "Saved.",
        );
        router.refresh();
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy("");
    }
  }

  return (
    <article className="card p-5">
      <header className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link
          href={`/leads/${email.lead_id}`}
          className="font-medium text-slate-900 underline-offset-4 hover:underline"
        >
          {email.company_name}
        </Link>
        <span>·</span>
        <span>{email.to_email}</span>
        {email.contact_role && <span className="text-slate-400">({email.contact_role})</span>}
        <span className="ml-auto flex items-center gap-2">
          <span className="font-mono">step {email.step}</span>
          <span className="uppercase">variant {email.version}</span>
          <EmailStatusBadge status={email.status} />
        </span>
      </header>

      <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <span className="font-medium">Fact used:</span>{" "}
        {email.fact ?? "No fact recorded"}{" "}
        {email.source_url && (
          <a
            className="underline underline-offset-2"
            href={email.source_url}
            target="_blank"
            rel="noreferrer"
          >
            source
          </a>
        )}
      </p>

      <div className="mt-3 space-y-2">
        <input
          className="input"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          aria-label="Subject"
        />
        <textarea
          className="input h-56 resize-y font-sans leading-5"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Email body"
        />
      </div>

      {email.error && email.error !== "sending" && (
        <p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs text-rose-700">
          Last send failed: {email.error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          className="btn-secondary btn-sm"
          disabled={busy !== "" || !dirty}
          onClick={() => call(`/api/emails/${email.id}`, "PATCH", { action: "edit", subject, body })}
        >
          {busy === `/api/emails/${email.id}` && dirty ? "Saving…" : "Save edits"}
        </button>
        <button
          className="btn-primary btn-sm"
          disabled={busy !== "" || email.status === "approved"}
          onClick={() =>
            call(`/api/emails/${email.id}`, "PATCH", { action: "approve" })
          }
        >
          Approve
        </button>
        <button
          className="btn-danger btn-sm"
          disabled={busy !== ""}
          onClick={() => call(`/api/emails/${email.id}`, "PATCH", { action: "reject" })}
        >
          Reject
        </button>
        {email.status === "approved" && (
          <button
            className="btn-primary btn-sm"
            disabled={busy !== ""}
            onClick={() => call(`/api/emails/${email.id}/send`, "POST")}
          >
            {busy.endsWith("/send") ? "Sending…" : "Send"}
          </button>
        )}
        <span className="text-[11px] text-slate-400">
          The send gate checks suppression, verification, cap, cooldown and demo mode.
        </span>
      </div>

      {message && <p className="mt-2 text-xs text-slate-700">{message}</p>}
    </article>
  );
}
