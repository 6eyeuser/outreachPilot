import { q } from "@/lib/db";
import { Board } from "@/components/Board";
import type { Stage } from "@/lib/stages";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const cards = await q<{
    id: string;
    company_name: string;
    domain: string;
    industry: string | null;
    fit_score: number | null;
    stage: Stage;
  }>(
    `SELECT id, company_name, domain, industry, fit_score, stage
     FROM leads
     WHERE stage <> 'suppressed'
     ORDER BY fit_score DESC NULLS LAST, company_name ASC`,
  );

  const suppressed = await q<{ company_name: string; domain: string }>(
    "SELECT company_name, domain FROM leads WHERE stage = 'suppressed' ORDER BY company_name",
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
        <p className="mt-1 text-sm text-slate-600">
          Drag a card, or use the menu. Illegal moves are refused by the state machine with{" "}
          <code className="rounded bg-slate-100 px-1 text-xs">409</code>.
        </p>
      </div>

      <Board cards={cards} />

      {suppressed.length > 0 && (
        <section className="card p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Suppressed (terminal)
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
            {suppressed.map((s) => (
              <li key={s.domain} className="chip bg-zinc-900 text-zinc-100 ring-zinc-800">
                {s.company_name}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
