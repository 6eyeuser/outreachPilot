import { NextResponse } from "next/server";
import { z } from "zod";
import { one } from "@/lib/db";
import { verifyEmail } from "@/lib/enrichment/verifyEmail";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";

const Body = z.object({
  email: z.string().email(),
  name: z.string().max(120).optional(),
  role: z.string().max(120).optional(),
  sourceUrl: z.string().url(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(400, "validation", parsed.error.issues[0]?.message ?? "Invalid body");
    }

    const lead = await one<{ id: string }>("SELECT id FROM leads WHERE id = $1", [id]);
    if (!lead) return fail(404, "not_found", "Lead not found");

    const email = parsed.data.email.toLowerCase();
    const status = await verifyEmail(email);

    const row = await one<{ id: string }>(
      `INSERT INTO contacts (lead_id, name, role, email, email_source_url, verify)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (lead_id, email) DO NOTHING
       RETURNING id`,
      [
        lead.id,
        parsed.data.name ?? null,
        parsed.data.role ?? null,
        email,
        parsed.data.sourceUrl,
        status,
      ],
    );
    if (!row) return fail(409, "exists", "That contact already exists for this lead");

    await logEvent(lead.id, "contact_added", { email, verify: status, source: parsed.data.sourceUrl });
    return NextResponse.json({ contactId: row.id, verify: status });
  } catch (e) {
    return toErrorResponse(e);
  }
}
