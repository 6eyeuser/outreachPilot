import { NextResponse } from "next/server";
import { z } from "zod";
import { one, q } from "@/lib/db";
import { canMove, Stage } from "@/lib/stages";
import { cancelFollowups } from "@/lib/mail/followups";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";

const Body = z.object({
  to: z.enum(["contacted", "replied", "meeting", "won", "lost", "suppressed"]),
  note: z.string().max(300).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(400, "validation", parsed.error.issues[0]?.message ?? "Invalid body");
    }

    const lead = await one<{ id: string; stage: Stage }>(
      "SELECT id, stage FROM leads WHERE id = $1",
      [id],
    );
    if (!lead) return fail(404, "not_found", "Lead not found");
    if (!canMove(lead.stage, parsed.data.to)) {
      return fail(
        409,
        "illegal_transition",
        `${lead.stage} → ${parsed.data.to} is not allowed`,
      );
    }

    await q("UPDATE leads SET stage = $1 WHERE id = $2", [parsed.data.to, lead.id]);
    if (["replied", "meeting", "won", "lost", "suppressed"].includes(parsed.data.to)) {
      await cancelFollowups(lead.id);
    }
    await logEvent(lead.id, "stage_changed", {
      from: lead.stage,
      to: parsed.data.to,
      note: parsed.data.note ?? null,
    });

    return NextResponse.json({ ok: true, stage: parsed.data.to });
  } catch (e) {
    return toErrorResponse(e);
  }
}
