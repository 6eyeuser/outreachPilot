import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { callPrep } from "@/lib/ai/callPrep";
import { fail, toErrorResponse } from "@/lib/api";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const lead = await one<any>("SELECT * FROM leads WHERE id = $1", [id]);
    if (!lead) return fail(404, "not_found", "Lead not found");

    const facts = await q<{ fact: string }>(
      "SELECT fact FROM research_facts WHERE lead_id = $1",
      [lead.id],
    );
    if (!facts.length) {
      return fail(409, "no_fact", "Enrich the lead first so call prep has real data to work from.");
    }

    const prep = await callPrep(
      {
        company_name: lead.company_name,
        industry: lead.industry,
        location: lead.location,
        summary: lead.summary,
        stage: lead.stage,
        fit_score: lead.fit_score,
      },
      facts.map((f) => f.fact),
    );
    return NextResponse.json(prep);
  } catch (e) {
    return toErrorResponse(e);
  }
}
