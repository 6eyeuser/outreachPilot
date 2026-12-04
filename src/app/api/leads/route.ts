import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { isStage } from "@/lib/stages";
import { toErrorResponse } from "@/lib/api";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const stage = url.searchParams.get("stage");
    const minScore = Number(url.searchParams.get("minScore") ?? "0");
    const industry = url.searchParams.get("industry");

    const where: string[] = [];
    const params: unknown[] = [];

    if (stage && isStage(stage)) {
      params.push(stage);
      where.push(`l.stage = $${params.length}`);
    }
    if (Number.isFinite(minScore) && minScore > 0) {
      params.push(minScore);
      where.push(`l.fit_score >= $${params.length}`);
    }
    if (industry) {
      params.push(industry);
      where.push(`l.industry = $${params.length}`);
    }

    const leads = await q(
      `SELECT l.*,
              (SELECT count(*)::int FROM contacts c WHERE c.lead_id = l.id) AS contact_count,
              (SELECT c.verify FROM contacts c WHERE c.lead_id = l.id
                ORDER BY (verify='valid') DESC LIMIT 1) AS contact_verify,
              (SELECT count(*)::int FROM research_facts f WHERE f.lead_id = l.id) AS fact_count
       FROM leads l
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY l.fit_score DESC NULLS LAST, l.created_at DESC`,
      params,
    );

    return NextResponse.json({ leads, count: leads.length });
  } catch (e) {
    return toErrorResponse(e);
  }
}
