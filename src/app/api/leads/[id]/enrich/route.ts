import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { fetchPage } from "@/lib/enrichment/fetchPage";
import { extract } from "@/lib/enrichment/extract";
import { verifyEmail } from "@/lib/enrichment/verifyEmail";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";
import { mapLimit } from "@/lib/util";

const PATHS = ["", "/about", "/careers", "/contact", "/team"];

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const lead = await one<any>("SELECT * FROM leads WHERE id = $1", [id]);
    if (!lead) return fail(404, "not_found", "Lead not found");

    let emailsAdded = 0;
    let factsAdded = 0;
    let pagesFetched = 0;

    const pages = await mapLimit(PATHS, 2, async (p) => {
      const url = lead.website + p;
      const html = await fetchPage(url);
      return html ? { url, html } : null;
    });

    for (const page of pages) {
      if (!page) continue;
      pagesFetched++;
      const { emails, facts } = extract(page.html, lead.domain);

      for (const e of emails) {
        const status = await verifyEmail(e.email);
        if (status === "invalid") continue;
        const row = await one(
          `INSERT INTO contacts (lead_id, role, email, email_source_url, verify)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (lead_id, email) DO NOTHING
           RETURNING id`,
          [lead.id, e.role ?? null, e.email.toLowerCase(), page.url, status],
        );
        if (row) emailsAdded++;
      }

      for (const fact of facts) {
        const row = await one(
          `INSERT INTO research_facts (lead_id, fact, source_url)
           VALUES ($1,$2,$3)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [lead.id, fact, page.url],
        );
        if (row) factsAdded++;
      }
    }

    await q("UPDATE leads SET enriched_at = now() WHERE id = $1", [lead.id]);
    await logEvent(lead.id, "enriched", { emailsAdded, factsAdded, pagesFetched });

    return NextResponse.json({ emailsAdded, factsAdded, pagesFetched });
  } catch (e) {
    return toErrorResponse(e);
  }
}
