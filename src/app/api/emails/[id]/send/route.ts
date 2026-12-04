import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { canSend, GATE_REASONS } from "@/lib/mail/canSend";
import { sendMail } from "@/lib/mail/gmail";
import { unsubscribeLink } from "@/lib/ai/draftEmail";
import { scheduleFollowups } from "@/lib/mail/followups";
import { logEvent } from "@/lib/events";
import { canMove, isStage } from "@/lib/stages";
import { fail, toErrorResponse } from "@/lib/api";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const gate = await canSend(id);
    if (!gate.ok) {
      const status = gate.reason === "daily_cap" ? 429 : gate.reason === "not_found" ? 404 : 409;
      return fail(status, gate.reason, `Blocked: ${GATE_REASONS[gate.reason] ?? gate.reason}`);
    }
    const row = gate.row;

    // Claim the row before touching Gmail so a double-click cannot send twice.
    const claimed = await one(
      "UPDATE emails SET status = 'failed', error = 'sending' WHERE id = $1 AND status = 'approved' RETURNING id",
      [row.id],
    );
    if (!claimed) return fail(409, "already_processing", "This email is already being sent");

    try {
      const prev = await one<{ gmail_thread_id: string | null }>(
        `SELECT gmail_thread_id FROM emails
         WHERE lead_id = $1 AND step = 0 AND gmail_thread_id IS NOT NULL`,
        [row.lead_id],
      );

      const sent = await sendMail({
        to: row.to_email,
        subject: row.subject,
        body: row.body,
        threadId: row.step > 0 ? prev?.gmail_thread_id ?? null : null,
        unsubUrl: unsubscribeLink(row.to_email),
      });

      await q(
        `UPDATE emails
         SET status = 'sent', error = NULL, sent_at = now(), gmail_message_id = $1, gmail_thread_id = $2
         WHERE id = $3`,
        [sent.messageId, sent.threadId, row.id],
      );

      if (row.step === 0 && isStage(row.stage) && canMove(row.stage, "contacted")) {
        await q("UPDATE leads SET stage = 'contacted' WHERE id = $1", [row.lead_id]);
        await scheduleFollowups(row.lead_id);
        await logEvent(row.lead_id, "stage_changed", { from: row.stage, to: "contacted" });
      }

      await logEvent(row.lead_id, "sent", { emailId: row.id, step: row.step });
      return NextResponse.json({ ok: true, threadId: sent.threadId });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gmail send failed";
      await q("UPDATE emails SET status = 'failed', error = $1 WHERE id = $2", [
        message.slice(0, 300),
        row.id,
      ]);
      await logEvent(row.lead_id, "send_failed", { error: message });
      return fail(502, "send_failed", `${message}. Re-approve to retry deliberately.`);
    }
  } catch (e) {
    return toErrorResponse(e);
  }
}
