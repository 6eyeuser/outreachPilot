import { z } from "zod";
import { one, q } from "@/lib/db";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";
import { NextResponse } from "next/server";

const Body = z.object({
  action: z.enum(["edit", "approve", "reject"]),
  subject: z.string().max(120).optional(),
  body: z.string().max(6000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return fail(400, "validation", parsed.error.issues[0]?.message ?? "Invalid body");
    }

    const email = await one<any>("SELECT * FROM emails WHERE id = $1", [id]);
    if (!email) return fail(404, "not_found", "Email not found");
    if (!["draft", "approved", "failed"].includes(email.status)) {
      return fail(409, "locked", `Email is ${email.status}`);
    }

    if (parsed.data.action === "edit") {
      const body = parsed.data.body ?? email.body;
      if (!body.includes("/unsubscribe?")) {
        return fail(400, "missing_optout", "The opt-out link must stay in the email");
      }
      await q(
        "UPDATE emails SET subject = $1, body = $2, status = 'draft', error = NULL WHERE id = $3",
        [parsed.data.subject ?? email.subject, body, email.id],
      );
      await logEvent(email.lead_id, "edited", { emailId: email.id });
    } else if (parsed.data.action === "approve") {
      // Re-approving a failed send is the deliberate retry path.
      await q("UPDATE emails SET status = 'approved', error = NULL WHERE id = $1", [email.id]);
      await logEvent(email.lead_id, "approved", { emailId: email.id });
    } else {
      await q("UPDATE emails SET status = 'rejected' WHERE id = $1", [email.id]);
      await logEvent(email.lead_id, "rejected", { emailId: email.id });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return toErrorResponse(e);
  }
}
