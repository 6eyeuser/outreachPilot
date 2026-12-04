import { getAnalytics } from "@/lib/analytics";
import { STAGE_LABELS, STAGES, type Stage } from "@/lib/stages";
import { pct } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const data = await getAnalytics();
  const { totals } = data;

  const funnelMap = new Map(data.funnel.map((f) => [f.stage, f.n]));
  const maxFunnel = Math.max(1, ...data.funnel.map((f) => f.n));
  const smallSample = totals.sent > 0 && totals.sent < 20;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">{data.note}</p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Leads" value={totals.leads} />
        <Kpi label="First emails sent" value={totals.sent} />
        <Kpi label="Replies" value={totals.replies} />
        <Kpi label="Meetings / won" value={totals.meetings} />
        <Kpi label="Suppressed" value={totals.suppressed} />
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Rates</h2>
          {smallSample && (
            <span className="chip bg-amber-50 text-amber-800 ring-amber-200">
              Small sample ({totals.sent} sends) — treat these as directional only
            </span>
          )}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <RateBar
            label="Reply rate"
            part={totals.replies}
            whole={totals.sent}
            hint="Replies ÷ first emails sent"
          />
          <RateBar
            label="Meeting rate"
            part={totals.meetings}
            whole={totals.sent}
            hint="Meetings or wins ÷ first emails sent"
          />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold">Funnel</h2>
        <ul className="mt-3 space-y-2">
          {STAGES.map((stage: Stage) => {
            const n = funnelMap.get(stage) ?? 0;
            return (
              <li key={stage} className="grid grid-cols-[110px_1fr_48px] items-center gap-3">
                <span className="text-xs text-slate-600">{STAGE_LABELS[stage]}</span>
                <span className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className="block h-2 rounded-full bg-slate-700"
                    style={{ width: `${(n / maxFunnel) * 100}%` }}
                  />
                </span>
                <span className="text-right font-mono text-xs text-slate-500">{n}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <h2 className="px-5 pt-5 text-sm font-semibold">By industry</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-2">Industry</th>
                <th className="px-3 py-2 text-right">Sent</th>
                <th className="px-3 py-2 text-right">Replied</th>
                <th className="px-5 py-2 text-right">Reply rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.byIndustry.map((row) => (
                <tr key={row.industry}>
                  <td className="px-5 py-2 text-slate-700">{row.industry}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs">{row.sent}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs">{row.replied}</td>
                  <td className="px-5 py-2 text-right font-mono text-xs text-slate-500">
                    {row.sent ? pct(row.replied, row.sent) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card overflow-hidden">
          <h2 className="px-5 pt-5 text-sm font-semibold">Message variant (A/B)</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-2">Variant</th>
                <th className="px-3 py-2 text-right">Sent</th>
                <th className="px-3 py-2 text-right">Replied</th>
                <th className="px-5 py-2 text-right">Reply rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.byVersion.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-4 text-xs text-slate-400">
                    No first emails sent yet.
                  </td>
                </tr>
              )}
              {data.byVersion.map((row) => (
                <tr key={row.version}>
                  <td className="px-5 py-2 font-mono text-xs">{row.version}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs">{row.sent}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs">{row.replied}</td>
                  <td className="px-5 py-2 text-right font-mono text-xs text-slate-500">
                    {row.sent ? pct(row.replied, row.sent) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-5 pb-4 pt-3 text-[11px] text-slate-400">
            Variants are assigned in code; there is no claim of significance at this volume.
          </p>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-sm font-semibold">Score bucket vs engagement</h2>
        <table className="mt-3 w-full border-collapse text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-5 py-2">Fit score</th>
              <th className="px-3 py-2 text-right">Leads</th>
              <th className="px-3 py-2 text-right">Replied / meeting / won</th>
              <th className="px-5 py-2 text-right">Engaged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.byScore.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-4 text-xs text-slate-400">
                  No scored leads yet.
                </td>
              </tr>
            )}
            {data.byScore.map((row) => (
              <tr key={row.bucket}>
                <td className="px-5 py-2 font-mono text-xs">
                  {row.bucket}–{row.bucket + 19}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs">{row.leads}</td>
                <td className="px-3 py-2 text-right font-mono text-xs">{row.engaged}</td>
                <td className="px-5 py-2 text-right font-mono text-xs text-slate-500">
                  {pct(row.engaged, row.leads)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 pb-4 pt-3 text-[11px] text-slate-400">
          If higher-scored leads do not engage more, the scoring rules need tuning. These rules are
          heuristics, not a trained model.
        </p>
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function RateBar({
  label,
  part,
  whole,
  hint,
}: {
  label: string;
  part: number;
  whole: number;
  hint: string;
}) {
  const ratio = whole ? part / whole : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        <span className="font-mono text-sm text-slate-900">{whole ? pct(part, whole) : "—"}</span>
      </div>
      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100">
        <span
          className="block h-2 rounded-full bg-emerald-500"
          style={{ width: `${Math.min(100, ratio * 100)}%` }}
        />
      </span>
      <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}
