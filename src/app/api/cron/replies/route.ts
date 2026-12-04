import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { isAuthorizedCron } from "@/lib/cron";
import { getThreadMessages, header } from "@/lib/mail/gmail";
import { classifyReply } from "@/lib/ai/classifyReply";
import { cancelFollowups } from "@/lib/mail/followups";
import { logEvent } from "@/lib/events";
import { hasGmail } from "@/lib/env";
import { fail, toErrorResponse } from "@/lib/api";

export async function POST(req: Request) {
  try {
    if (!isAuthorizedCron(req)) {
      return fail(401, "unauthorized", "Send the cron secret in X-Cron-Secret");
    }
    if (!hasGmail()) {
      return fail(
        409,
        "gmail_not_configured",
        "Gmail credentials are missing, so sent threads cannot be polled.",
      );
    }

    const threads = await q<{
      lead_id: string;
      gmail_thread_id: string;
      gmail_message_id: string;
      to_email: string;
      stage: string;
    }>(
      `SELECT DISTINCT ON (e.gmail_thread_id)
              e.lead_id, e.gmail_thread_id, e.gmail_message_id, c.email AS to_email, l.stage
       FROM emails e
       JOIN leads l ON l.id = e.lead_id
       JOIN contacts c ON c.id = e.contact_id
       WHERE e.status = 'sent' AND l.stage = 'contacted' AND e.gmail_thread_id IS NOT NULL
       ORDER BY e.gmail_thread_id, e.sent_at DESC`,
    );

    let found = 0;
    let errors = 0;

    for (const t of threads) {
      try {
        const msgs = await getThreadMessages(t.gmail_thread_id);
        const inbound = msgs.find(
          (m) =>
            m.id &&
            m.id !== t.gmail_message_id &&
            header(m, "From").toLowerCase().includes(t.to_email.toLowerCase()),
        );
        if (!inbound?.id) continue;
        if (await one("SELECT 1 FROM replies WHERE gmail_message_id = $1", [inbound.id])) continue;

        const snippet = inbound.snippet ?? "";
        const cls = await classifyReply(snippet);

        await q(
          `INSERT INTO replies (lead_id, gmail_message_id, snippet, classification, suggested_reply)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (gmail_message_id) DO NOTHING`,
          [t.lead_id, inbound.id, snippet, cls.classification, cls.suggested_reply],
        );
        await cancelFollowups(t.lead_id);

        if (cls.classification === "unsubscribe") {
          await q(
            "INSERT INTO suppressions (email, reason) VALUES ($1,'unsubscribe') ON CONFLICT DO NOTHING",
            [t.to_email.toLowerCase()],
          );
          await q("UPDATE leads SET stage = 'suppressed' WHERE id = $1", [t.lead_id]);
        } else {
          await q("UPDATE leads SET stage = 'replied' WHERE id = $1", [t.lead_id]);
        }

        await logEvent(t.lead_id, "replied", {
          classification: cls.classification,
          gmailMessageId: inbound.id,
        });
        found++;
      } catch (e) {
        errors++;
        console.error("[cron/replies]", e);
      }
    }

    return NextResponse.json({ checked: threads.length, newReplies: found, errors });
  } catch (e) {
    return toErrorResponse(e);
  }
}
