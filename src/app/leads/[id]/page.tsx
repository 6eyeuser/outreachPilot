import Link from "next/link";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db";
import { EmailStatusBadge, ScoreBadge, StageBadge } from "@/components/badges";
import { LeadActions } from "@/components/LeadActions";
import { StageActions } from "@/components/StageActions";
import { ManualContactForm } from "@/components/ManualContactForm";
import { CallPrepPanel } from "@/components/CallPrepPanel";
import { hasGrok } from "@/lib/env";
import { relativeTime, shortDate } from "@/lib/util";
import type { Stage } from "@/lib/stages";

export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const lead = await one<any>(
    `SELECT l.*, c.industry AS campaign_industry, c.lead_type
     FROM leads l LEFT JOIN campaigns c ON c.id = l.campaign_id
     WHERE l.id = $1`,
    [id],
  );
  if (!lead) notFound();

  const [contacts, facts, emails, replies, events, followups] = await Promise.all([
    q<any>("SELECT * FROM contacts WHERE lead_id = $1 ORDER BY (role IS NOT NULL) DESC, email", [id]),
    q<any>("SELECT * FROM research_facts WHERE lead_id = $1 ORDER BY fact", [id]),
    q<any>(
      `SELECT e.*, c.email AS to_email, f.fact AS fact, f.source_url AS fact_source
       FROM emails e
       JOIN contacts c ON c.id = e.contact_id
       LEFT JOIN research_facts f ON f.id = e.fact_id
       WHERE e.lead_id = $1
       ORDER BY e.step ASC`,
      [id],
    ),
    q<any>("SELECT * FROM replies WHERE lead_id = $1 ORDER BY received_at DESC", [id]),
    q<any>("SELECT * FROM events WHERE lead_id = $1 ORDER BY created_at DESC LIMIT 40", [id]),
    q<any>("SELECT * FROM followups WHERE lead_id = $1 ORDER BY step", [id]),
  ]);

  const reasons: { points: number; reason: string }[] = Array.isArray(lead.fit_reasons)
    ? lead.fit_reasons
    : [];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/leads" className="text-xs text-slate-500 hover:text-slate-900">
          ← Back to leads
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{lead.company_name}</h1>
              <StageBadge stage={lead.stage} />
              <ScoreBadge score={lead.fit_score} reasons={lead.fit_reasons} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              <a
                href={lead.website}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {lead.domain}
              </a>
              {lead.location ? ` · ${lead.location}` : ""}
              {lead.industry ? ` · ${lead.industry}` : ""}
            </p>
            {lead.summary && <p className="mt-2 max-w-2xl text-sm text-slate-600">{lead.summary}</p>}
            {lead.source_url && (
              <p className="mt-1 text-xs text-slate-400">
                Found at{" "}
                <a className="underline" href={lead.source_url} target="_blank" rel="noreferrer">
                  {lead.source_url}
                </a>
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <LeadActions leadId={lead.id} />
            <StageActions leadId={lead.id} stage={lead.stage as Stage} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Emails</h2>
              <span className="text-xs text-slate-400">{emails.length} step(s)</span>
            </div>
            {emails.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No emails yet. Enrich and score first, then use “Draft”.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {emails.map((email) => (
                  <article key={email.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono">step {email.step}</span>
                      <span className="uppercase">variant {email.version}</span>
                      <EmailStatusBadge status={email.status} />
                      <span className="ml-auto">to {email.to_email}</span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{email.subject}</h3>
                    <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-xs leading-5 text-slate-600">
                      {email.body}
                    </pre>
                    {email.fact && (
                      <p className="mt-3 rounded-md bg-slate-50 p-2 text-xs text-slate-600">
                        <span className="font-medium">Fact cited:</span> {email.fact}
                        {email.fact_source && (
                          <>
                            {" — "}
                            <a
                              className="underline"
                              href={email.fact_source}
                              target="_blank"
                              rel="noreferrer"
                            >
                              source
                            </a>
                          </>
                        )}
                      </p>
                    )}
                    {email.error && email.error !== "sending" && (
                      <p className="mt-2 text-xs text-rose-600">Error: {email.error}</p>
                    )}
                    <p className="mt-2 text-[11px] text-slate-400">
                      {email.sent_at ? `Sent ${shortDate(email.sent_at)}` : `Created ${shortDate(email.created_at)}`}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Replies</h2>
            {replies.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No replies detected yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {replies.map((reply) => (
                  <li key={reply.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="chip bg-amber-50 text-amber-800 ring-amber-200">
                        {reply.classification}
                      </span>
                      <span className="text-slate-400">{relativeTime(reply.received_at)}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{reply.snippet}</p>
                    {reply.suggested_reply && (
                      <p className="mt-2 rounded-md bg-slate-50 p-2 text-xs text-slate-600">
                        <span className="font-medium">Suggested response:</span>{" "}
                        {reply.suggested_reply}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Activity</h2>
            <ol className="mt-3 space-y-2">
              {events.map((event) => (
                <li key={event.id} className="flex gap-3 text-xs">
                  <span className="w-24 shrink-0 font-mono text-slate-400">
                    {relativeTime(event.created_at)}
                  </span>
                  <span className="font-medium text-slate-700">{event.type}</span>
                  <span className="truncate text-slate-400">
                    {JSON.stringify(event.payload)}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="text-sm font-semibold">Why this score</h2>
            {reasons.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                Not scored yet. Run “Score” to see the reasons.
              </p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                    <span className="mt-0.5 rounded bg-slate-100 px-1 font-mono text-[10px] text-slate-700">
                      +{r.points}
                    </span>
                    {r.reason}
                  </li>
                ))}
              </ul>
            )}
            {lead.enriched_at && (
              <p className="mt-3 text-[11px] text-slate-400">
                Enriched {shortDate(lead.enriched_at)}
              </p>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Contacts</h2>
            {contacts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No public contacts found. Enrich again, or add one you found yourself.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {contacts.map((contact) => (
                  <li key={contact.id} className="text-xs">
                    <div className="font-medium text-slate-900">{contact.email}</div>
                    <div className="text-slate-600">
                      {[contact.name, contact.role].filter(Boolean).join(" · ") || "No role listed"}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span
                        className={`chip ${
                          contact.verify === "valid"
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : contact.verify === "invalid"
                              ? "bg-rose-50 text-rose-700 ring-rose-200"
                              : "bg-amber-50 text-amber-800 ring-amber-200"
                        }`}
                      >
                        {contact.verify}
                      </span>
                      <a
                        className="text-slate-500 underline underline-offset-2"
                        href={contact.email_source_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        source
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <ManualContactForm leadId={lead.id} />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Research facts</h2>
            {facts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No facts stored yet.</p>
            ) : (
              <ul className="mt-3 space-y-3 text-xs">
                {facts.map((fact) => (
                  <li key={fact.id}>
                    <p className="text-slate-700">{fact.fact}</p>
                    <a
                      className="mt-1 inline-block text-slate-400 underline underline-offset-2"
                      href={fact.source_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {fact.source_url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Cadence</h2>
            {followups.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                Follow-ups are scheduled when the first email is sent.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {followups.map((f) => (
                  <li key={f.id} className="flex items-center justify-between">
                    <span className="text-slate-600">
                      Step {f.step} · due {shortDate(f.due_at)}
                    </span>
                    <span className="chip bg-slate-100 text-slate-600 ring-slate-200">
                      {f.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold">Call prep</h2>
            <p className="mt-1 text-xs text-slate-500">
              A one-page brief for a discovery call, built only from the facts above.
            </p>
            <div className="mt-2">
              <CallPrepPanel leadId={lead.id} configured={hasGrok()} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
