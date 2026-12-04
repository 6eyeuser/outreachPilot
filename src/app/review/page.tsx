import Link from "next/link";
import { q } from "@/lib/db";
import { EmailCard } from "@/components/EmailCard";
import { isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const emails = await q<any>(
    `SELECT e.id, e.lead_id, e.step, e.version, e.subject, e.body, e.status, e.error,
            l.company_name, l.domain, c.email AS to_email, c.role AS contact_role,
            f.fact AS fact, f.source_url AS source_url
     FROM emails e
     JOIN leads l ON l.id = e.lead_id
     JOIN contacts c ON c.id = e.contact_id
     LEFT JOIN research_facts f ON f.id = e.fact_id
     WHERE e.status IN ('draft','approved','failed')
     ORDER BY CASE e.status WHEN 'draft' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
              e.created_at ASC`,
  );

  const rejected = await q<{ n: number }>(
    "SELECT count(*)::int AS n FROM emails WHERE status = 'rejected'",
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Review queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Nothing leaves without your approval. Each draft cites one stored fact and carries the
          opt-out line.
        </p>
        {isDemoMode() && (
          <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Demo mode: sends are only allowed to addresses in <code>TEST_ALLOWLIST</code>. Real
            addresses will be blocked with <code>demo_mode_block</code>.
          </p>
        )}
      </div>

      {emails.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          Nothing waiting. Create drafts from a{" "}
          <Link href="/leads" className="font-medium text-slate-900 underline underline-offset-4">
            lead
          </Link>{" "}
          after enriching it.
        </div>
      ) : (
        <div className="space-y-4">
          {emails.map((email) => (
            <EmailCard
              key={email.id}
              email={{
                id: email.id,
                lead_id: email.lead_id,
                company_name: email.company_name,
                domain: email.domain,
                to_email: email.to_email,
                contact_role: email.contact_role,
                step: email.step,
                version: email.version,
                subject: email.subject,
                body: email.body,
                status: email.status,
                error: email.error,
                fact: email.fact,
                source_url: email.source_url,
              }}
            />
          ))}
        </div>
      )}

      {rejected[0]?.n > 0 && (
        <p className="text-xs text-slate-400">
          {rejected[0].n} rejected draft{rejected[0].n === 1 ? "" : "s"} kept out of the queue.
        </p>
      )}
    </div>
  );
}
