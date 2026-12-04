import Link from "next/link";
import { q } from "@/lib/db";
import { STAGES, STAGE_LABELS, isStage } from "@/lib/stages";
import { FactCount, ScoreBadge, StageBadge } from "@/components/badges";
import { LeadActions } from "@/components/LeadActions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ stage?: string; minScore?: string }>;

export default async function LeadsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const stage = isStage(sp.stage) ? sp.stage : "";
  const minScore = Math.max(0, Math.min(100, Number(sp.minScore ?? "0") || 0));

  const params: unknown[] = [];
  const where: string[] = [];
  if (stage) {
    params.push(stage);
    where.push(`l.stage = $${params.length}`);
  }
  if (minScore > 0) {
    params.push(minScore);
    where.push(`l.fit_score >= $${params.length}`);
  }

  const leads = await q<any>(
    `SELECT l.*,
            (SELECT count(*)::int FROM contacts c WHERE c.lead_id = l.id) AS contact_count,
            (SELECT c.verify FROM contacts c WHERE c.lead_id = l.id
              ORDER BY (verify='valid') DESC LIMIT 1) AS contact_verify,
            (SELECT count(*)::int FROM research_facts f WHERE f.lead_id = l.id) AS fact_count,
            (SELECT count(*)::int FROM emails e WHERE e.lead_id = l.id AND e.status IN ('draft','approved','failed')) AS pending_drafts
     FROM leads l
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY l.fit_score DESC NULLS LAST, l.created_at DESC`,
    params,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="mt-1 text-sm text-slate-600">
            {leads.length} lead{leads.length === 1 ? "" : "s"}
            {stage ? ` in ${STAGE_LABELS[stage]}` : ""}
            {minScore ? ` with score ≥ ${minScore}` : ""}.
          </p>
        </div>
        <form className="flex items-end gap-2" method="get">
          <div>
            <label className="label" htmlFor="stage">
              Stage
            </label>
            <select id="stage" name="stage" defaultValue={stage} className="input py-1.5">
              <option value="">All</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="minScore">
              Min score
            </label>
            <select id="minScore" name="minScore" defaultValue={String(minScore)} className="input py-1.5">
              {[0, 40, 60, 80].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "Any" : `≥ ${n}`}
                </option>
              ))}
            </select>
          </div>
          <button className="btn-secondary h-[34px]">Filter</button>
        </form>
      </div>

      {leads.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          No leads match.{" "}
          <Link href="/" className="font-medium text-slate-900 underline underline-offset-4">
            Run a search
          </Link>{" "}
          to create a campaign.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-2.5">Company</th>
                <th className="px-4 py-2.5">Stage</th>
                <th className="px-4 py-2.5">Score</th>
                <th className="px-4 py-2.5">Contact</th>
                <th className="px-4 py-2.5">Research</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((lead) => (
                <tr key={lead.id} className="align-top hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium text-slate-900 underline-offset-4 hover:underline"
                    >
                      {lead.company_name}
                    </Link>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {lead.domain}
                      {lead.location ? ` · ${lead.location}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StageBadge stage={lead.stage} />
                  </td>
                  <td className="px-4 py-3">
                    <ScoreBadge score={lead.fit_score} reasons={lead.fit_reasons} />
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {lead.contact_count > 0 ? (
                      <span className="text-slate-600">
                        {lead.contact_count} found
                        {lead.contact_verify === "role_based" && (
                          <span className="ml-1 text-amber-700">(role inbox)</span>
                        )}
                      </span>
                    ) : (
                      <span className="text-slate-400">None yet</span>
                    )}
                    {lead.pending_drafts > 0 && (
                      <div className="mt-1">
                        <Link
                          href="/review"
                          className="text-[11px] font-medium text-indigo-700 underline underline-offset-2"
                        >
                          {lead.pending_drafts} awaiting review
                        </Link>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <FactCount n={lead.fact_count} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end">
                      <LeadActions leadId={lead.id} compact />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
