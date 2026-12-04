import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { fitScore } from "@/lib/scoring/fitScore";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const lead = await one<any>(
      `SELECT l.*, c.industry AS target, c.lead_type AS lead_type
       FROM leads l LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE l.id = $1`,
      [id],
    );
    if (!lead) return fail(404, "not_found", "Lead not found");

    const contacts = await q<{ role: string | null; verify: string }>(
      "SELECT role, verify FROM contacts WHERE lead_id = $1",
      [lead.id],
    );
    const facts = await q<{ fact: string }>(
      "SELECT fact FROM research_facts WHERE lead_id = $1",
      [lead.id],
    );

    const { score, reasons } = fitScore({
      lead,
      contacts,
      facts,
      targetIndustry: lead.target ?? lead.industry ?? "",
      leadType: lead.lead_type ?? "hiring_partner",
    });

    await q("UPDATE leads SET fit_score = $1, fit_reasons = $2 WHERE id = $3", [
      score,
      JSON.stringify(reasons),
      lead.id,
    ]);
    await logEvent(lead.id, "scored", { score });

    return NextResponse.json({ score, reasons });
  } catch (e) {
    return toErrorResponse(e);
  }
}
