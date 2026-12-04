# OutreachPilot

An AI business development copilot: type an industry → find companies → enrich and score
leads → draft research-based cold emails with Grok → approve and send via Gmail → track
replies, follow-ups and pipeline.

Built as an independent portfolio prototype (Next.js App Router · Postgres · Gmail API ·
xAI Grok · Search API). It is **not** a Scaler product and it is **not** a mail-merge tool.
It is the workflow a BD person actually runs: find → qualify → research → reach out →
follow up → learn what works.

## Quick start

```bash
cd outreachpilot
npm install
npm run dev          # http://localhost:3000
```

No database setup is required. Without `DATABASE_URL` the app runs on **PGlite**, real
Postgres compiled to WASM, stored in `.data/pglite`. The schema and sample data are applied
automatically on first request.

To use your own Postgres instead:

```bash
cp .env.example .env.local      # set DATABASE_URL
npm run db:setup                # apply db/schema.sql + db/seed.sql
npm run dev
```

## Configuration (all optional)

| Variable | Without it |
|---|---|
| `DATABASE_URL` | embedded PGlite in `.data/pglite` |
| `SEARCH_API_KEY` / `SEARCH_API_URL` | discovery uses a clearly labelled demo dataset |
| `XAI_API_KEY` / `GROK_MODEL` | drafts, reply classification and call prep fall back to local rules/templates |
| Gmail OAuth trio + `SENDER_EMAIL` | sending returns `gmail_not_configured`; nothing is sent |
| `DEMO_MODE`, `DAILY_SEND_CAP`, `TEST_ALLOWLIST` | demo mode on, cap 15/day, only allowlisted recipients |
| `CRON_SECRET` | cron endpoints answer `401` |
| `UNSUBSCRIBE_SECRET` | opt-out links cannot be generated, so drafts are refused |

`.env.local` ships local-only demo values (no real credentials). Keep it out of version control.

## Walkthrough (3 minutes)

1. **Search** — industry `fintech`, location `Bangalore`, lead type *hiring partner*.
   Shows found / added / duplicates. Then open **Leads**.
2. **Enrich** a lead — reads the company's own pages within `robots.txt`, extracts public
   emails and 1–3 source-backed facts, checks syntax + MX records.
3. **Score** — hover the score in the table (or open the lead) to see the reasons.
4. **Draft** — one short email citing exactly one stored fact, plus the opt-out line.
5. **Review** — edit, approve. Sending to a non-allowlisted address is refused with
   `demo_mode_block`; sending to an allowlisted test inbox goes through the gate.
6. **Replies** — `POST /api/cron/replies` with `X-Cron-Secret` polls sent threads,
   classifies the reply, cancels follow-ups and moves the lead to `replied`.
7. **Pipeline** — drag a card; an illegal move is refused with `409`.
8. **Analytics** — reply rate and meeting rate by industry, variant and score bucket.
9. **Unsubscribe** — the opt-out link moves the address to `suppressions`; the send gate
   then refuses it everywhere.

Cron jobs (wire to Vercel Cron or `node-cron`):

```bash
curl -X POST http://localhost:3000/api/cron/followups -H "X-Cron-Secret: $CRON_SECRET"
curl -X POST http://localhost:3000/api/cron/replies   -H "X-Cron-Secret: $CRON_SECRET"
```

## Architecture

```
Search / Leads / Review / Pipeline / Analytics (Next.js UI)
                    │ JSON
            Route handlers (zod validation)
                    │
 Discovery → Enrichment → Scoring → Drafting → Send gate → Reply engine
      │           │            │          │            │             │
      └───────────┴────────────┴──────────┴────────────┴─────────────┘
                              Postgres
```

- **Pipeline of small stages.** Each stage reads rows in one state and writes the next.
- **Idempotency.** `UNIQUE(domain)`, `UNIQUE(lead_id, email)`, `UNIQUE(lead_id, step)`,
  `UNIQUE(gmail_message_id)`.
- **One send gate.** `src/lib/mail/canSend.ts` is the only path to Gmail.
- **LLM writes, code decides.** Grok only sees stored facts; validation rejects numbers,
  links or hype that are not in the fact, and the opt-out footer is appended by code.
- **Everything is an event.** Every state change writes to `events`.
- **Human in the loop.** Drafts wait for approval.

## Responsible use (built in, not bolted on)

| Risk | Mitigation |
|---|---|
| Double send | row claimed before Gmail; unique message id |
| Duplicate leads/drafts | unique constraints |
| Hallucinated claims | drafts need a stored fact; validator rejects invented numbers/links |
| Spam complaints | daily cap, 30-day domain cooldown, opt-out in every mail, suppression honoured everywhere |
| Scraping violations | `robots.txt` respected, official sites only, no LinkedIn, identified user agent |
| Wrong recipients | only addresses published on the company's own site; no guessing |
| Accidental outreach | `DEMO_MODE` allowlist |
| Secrets in client | server-only env reads |

Cold-email rules differ by country (for example India's DPDP Act and platform sender
policies). Keep volumes small, identify yourself and honour opt-outs. This is not legal advice.

## Honest limitations

- Public pages rarely list the HR head's direct email. The prototype stores what is publicly
  listed and flags role inboxes (`info@`, `hr@`) as `role_based`. It never guesses.
- An MX check proves the domain accepts mail; it cannot prove a mailbox exists. Bounces are
  expected and are added to the suppression list.
- Scoring rules are hand-written heuristics, not a trained model trained on reply data.
- Open rates are not tracked because they are unreliable. Only replies and meetings are measured.
- The demo was exercised on a handful of sample leads with test inboxes; reply and meeting rates
  at that volume are directional only.
- With no API keys, discovery, drafting and reply classification use clearly labelled local
  fallbacks so the workflow can still be demonstrated.

## Repository notes

This folder is self-contained; the surrounding repository contains other unrelated projects.
Sample data is fictional and uses the reserved `.example.com` domain.
