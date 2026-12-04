import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { q } from "@/lib/db";
import { shortDate } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const campaigns = await q<{
    id: string;
    industry: string;
    lead_type: string;
    created_at: string;
    lead_count: number;
  }>(`
    SELECT c.id, c.industry, c.lead_type, c.created_at,
           (SELECT count(*)::int FROM leads l WHERE l.campaign_id = c.id) AS lead_count
    FROM campaigns c
    ORDER BY c.created_at DESC
    LIMIT 5
  `);

  const counts = await q<{ leads: number; drafts: number; replies: number }>(`
    SELECT
      (SELECT count(*)::int FROM leads) AS leads,
      (SELECT count(*)::int FROM emails WHERE status IN ('draft','approved','failed')) AS drafts,
      (SELECT count(*)::int FROM replies) AS replies
  `);
  const totals = counts[0];

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
          Business development workflow
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Find companies, qualify them, then earn the reply.
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Type an industry. OutreachPilot discovers companies, reads their public pages for
          contacts and source-backed facts, scores the fit, and drafts a short cold email that
          cites exactly one real fact. Nothing is sent until you approve it.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
          <Link href="/review" className="chip bg-white ring-slate-200 hover:bg-slate-50">
            {totals?.drafts ?? 0} awaiting review
          </Link>
          <Link href="/pipeline" className="chip bg-white ring-slate-200 hover:bg-slate-50">
            {totals?.leads ?? 0} leads in pipeline
          </Link>
          <Link href="/analytics" className="chip bg-white ring-slate-200 hover:bg-slate-50">
            {totals?.replies ?? 0} replies tracked
          </Link>
        </div>
      </section>

      <SearchForm />

      <section className="grid gap-4 md:grid-cols-3">
        <Step
          n="01"
          title="Discover"
          body="Search public results, normalise to root domains, drop directories and duplicates."
        />
        <Step
          n="02"
          title="Qualify"
          body="Read the company's own pages within robots.txt, verify MX records, score with reasons."
        />
        <Step
          n="03"
          title="Reach out"
          body="Grok drafts from stored facts only. You edit, approve, then the send gate decides."
        />
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-900">Recent campaigns</h2>
        {campaigns.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No campaigns yet — run a search above to create one.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {campaigns.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span className="font-medium text-slate-900">{c.industry}</span>
                <span className="chip bg-slate-100 text-slate-600 ring-slate-200">
                  {c.lead_type.replace("_", " ")}
                </span>
                <span className="text-slate-500">
                  {c.lead_count} lead{c.lead_count === 1 ? "" : "s"}
                </span>
                <span className="ml-auto text-xs text-slate-400">{shortDate(c.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="card p-4">
      <div className="font-mono text-xs text-slate-400">{n}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{title}</div>
      <p className="mt-1 text-sm leading-6 text-slate-600">{body}</p>
    </div>
  );
}
