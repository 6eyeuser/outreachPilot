import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { cancelFollowups } from "@/lib/mail/followups";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";

function expectedSignature(email: string): string {
  const secret = process.env.UNSUBSCRIBE_SECRET;
  if (!secret) throw new Error("UNSUBSCRIBE_SECRET is not set");
  return createHmac("sha256", secret).update(email.toLowerCase()).digest("hex").slice(0, 24);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { e?: string; s?: string } | null;
    const email = (body?.e ?? "").trim().toLowerCase();
    const sig = body?.s ?? "";

    if (!email || !sig) return fail(400, "bad_signature", "Missing email or signature");

    const expected = expectedSignature(email);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return fail(400, "bad_signature", "This opt-out link is not valid");
    }

    await q(
      "INSERT INTO suppressions (email, reason) VALUES ($1,'unsubscribe') ON CONFLICT DO NOTHING",
      [email],
    );

    const leads = await q<{ id: string }>(
      "SELECT DISTINCT l.id FROM leads l JOIN contacts c ON c.lead_id = l.id WHERE c.email = $1",
      [email],
    );
    for (const lead of leads) {
      await q("UPDATE leads SET stage = 'suppressed' WHERE id = $1", [lead.id]);
      await cancelFollowups(lead.id);
      await logEvent(lead.id, "unsubscribed", { email });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return toErrorResponse(e);
  }
}
