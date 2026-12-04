import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { isAuthorizedCron } from "@/lib/cron";
import {
  createDraft,
  hasDraftForStep,
  markFollowupDrafted,
} from "@/lib/leads/createDraft";
import { logEvent } from "@/lib/events";
import { fail, toErrorResponse } from "@/lib/api";

export async function POST(req: Request) {
  try {
    if (!isAuthorizedCron(req)) {
      return fail(401, "unauthorized", "Send the cron secret in X-Cron-Secret");
    }

    // Only leads still in 'contacted' (i.e. no reply) get follow-up drafts.
    const due = await q<{ id: string; lead_id: string; step: number }>(
      `SELECT f.id, f.lead_id, f.step
       FROM followups f JOIN leads l ON l.id = f.lead_id
       WHERE f.status = 'pending' AND f.due_at <= now() AND l.stage = 'contacted'
       ORDER BY f.due_at ASC`,
    );

    let drafted = 0;
    let alreadyDrafted = 0;
    let skipped = 0;

    for (const f of due) {
      if (await hasDraftForStep(f.lead_id, f.step)) {
        await markFollowupDrafted(f.lead_id, f.step);
        alreadyDrafted++;
        continue;
      }
      const result = await createDraft(f.lead_id, f.step);
      if (result.ok) {
        await markFollowupDrafted(f.lead_id, f.step);
        drafted++;
        await logEvent(f.lead_id, "followup_drafted", { step: f.step, emailId: result.emailId });
      } else {
        skipped++;
      }
    }

    // Cadence exhausted with no reply → lost (reason no_response).
    const closed = await q<{ id: string }>(
      `UPDATE leads SET stage = 'lost'
       WHERE stage = 'contacted' AND id IN (
         SELECT lead_id FROM emails
         WHERE step = 2 AND status = 'sent' AND sent_at < now() - interval '5 days'
       )
       RETURNING id`,
    );
    for (const lead of closed) {
      await cancelPendingFollowups(lead.id);
      await logEvent(lead.id, "stage_changed", {
        from: "contacted",
        to: "lost",
        reason: "no_response",
      });
    }

    return NextResponse.json({
      due: due.length,
      drafted,
      alreadyDrafted,
      skipped,
      closedWithoutResponse: closed.length,
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

async function cancelPendingFollowups(leadId: string) {
  await q("UPDATE followups SET status = 'cancelled' WHERE lead_id = $1 AND status = 'pending'", [
    leadId,
  ]);
}
