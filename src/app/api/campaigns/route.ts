import { NextResponse } from "next/server";
import { z } from "zod";
import { one } from "@/lib/db";
import { searchCompanies } from "@/lib/discovery/search";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";
import { q } from "@/lib/db";

const Body = z.object({
  industry: z.string().min(2).max(80),
  location: z.string().max(60).optional(),
  leadType: z.enum(["hiring_partner", "corporate_training", "college"]).default("hiring_partner"),
});

export async function POST(req: Request) {
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(400, "validation", parsed.error.issues[0]?.message ?? "Invalid body");
    }
    const { industry, location, leadType } = parsed.data;

    const campaign = await one<{ id: string }>(
      "INSERT INTO campaigns (industry, lead_type) VALUES ($1,$2) RETURNING id",
      [industry, leadType],
    );
    if (!campaign) return fail(500, "internal_error", "Could not create campaign");

    const discovery = await searchCompanies(industry, location);
    let added = 0;

    for (const c of discovery.candidates) {
      const row = await one<{ id: string }>(
        `INSERT INTO leads (campaign_id, company_name, domain, website, industry, location, summary, source_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (domain) DO NOTHING
         RETURNING id`,
        [
          campaign.id,
          c.name,
          c.domain,
          c.website,
          industry,
          location ?? null,
          c.summary,
          c.source,
        ],
      );
      if (row) {
        added++;
        await logEvent(row.id, "lead_found", { source: c.source, campaignId: campaign.id });
      }
    }

    await logEvent(null, "campaign_created", {
      campaignId: campaign.id,
      industry,
      location: location ?? null,
      leadType,
      found: discovery.candidates.length,
      added,
    });

    return NextResponse.json({
      campaignId: campaign.id,
      found: discovery.candidates.length,
      added,
      duplicates: discovery.candidates.length - added,
      mode: discovery.mode,
      queries: discovery.queries,
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function GET() {
  const campaigns = await q(
    `SELECT c.*, count(l.id)::int AS lead_count
     FROM campaigns c LEFT JOIN leads l ON l.campaign_id = c.id
     GROUP BY c.id ORDER BY c.created_at DESC LIMIT 20`,
  );
  return NextResponse.json({ campaigns });
}
