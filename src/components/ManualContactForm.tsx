"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ManualContactForm({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ email: "", name: "", role: "", sourceUrl: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/leads/${leadId}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          name: form.name || undefined,
          role: form.role || undefined,
          sourceUrl: form.sourceUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`${data.error}: ${data.message}`);
      setMessage(`Added (${data.verify})`);
      setForm({ email: "", name: "", role: "", sourceUrl: "" });
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="btn-secondary btn-sm" onClick={() => setOpen(true)}>
        Add a contact manually
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs text-slate-600">
        Only add an address you found published. The source URL is stored as proof.
      </p>
      <input
        className="input"
        type="email"
        required
        placeholder="name@company.com"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          className="input"
          placeholder="Name (optional)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="input"
          placeholder="Role (optional)"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        />
      </div>
      <input
        className="input"
        type="url"
        required
        placeholder="https://company.com/contact (public source)"
        value={form.sourceUrl}
        onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
      />
      <div className="flex items-center gap-2">
        <button className="btn-primary btn-sm" disabled={busy}>
          {busy ? "Adding…" : "Save contact"}
        </button>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      {message && <p className="text-xs text-slate-600">{message}</p>}
    </form>
  );
}
