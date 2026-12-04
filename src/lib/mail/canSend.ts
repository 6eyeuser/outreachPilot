import { one } from "../db";
import { dailySendCap, isDemoMode, testAllowlist } from "../env";

export type SendableEmail = {
  id: string;
  lead_id: string;
  contact_id: string;
  step: number;
  subject: string;
  body: string;
  status: string;
  to_email: string;
  verify: string;
  stage: string;
  domain: string;
};

export type GateResult =
  | { ok: true; row: SendableEmail }
  | { ok: false; reason: string };

export const GATE_REASONS: Record<string, string> = {
  not_found: "Email not found",
  not_approved: "Email has not been approved",
  suppressed: "Recipient is on the suppression list",
  invalid_email: "Recipient address failed verification",
  stage_blocks_followup: "Lead has already replied or the stage no longer allows a follow-up",
  missing_optout: "Email is missing the unsubscribe link",
  daily_cap: "Daily send cap reached",
  domain_cooldown: "Another contact at this domain was emailed in the last 30 days",
  demo_mode_block: "Demo mode is on and this recipient is not in TEST_ALLOWLIST",
};

/**
 * The only path to Gmail. Every rule from the design doc is enforced here, and
 * `send` refuses to proceed unless this returns ok.
 */
export async function canSend(emailId: string): Promise<GateResult> {
  const row = await one<SendableEmail>(
    `SELECT e.id, e.lead_id, e.contact_id, e.step, e.subject, e.body, e.status,
            c.email AS to_email, c.verify, l.stage, l.domain
     FROM emails e
     JOIN contacts c ON c.id = e.contact_id
     JOIN leads l ON l.id = e.lead_id
     WHERE e.id = $1`,
    [emailId],
  );
  if (!row) return { ok: false, reason: "not_found" };

  if (row.status !== "approved") return { ok: false, reason: "not_approved" };
  if (await one("SELECT 1 FROM suppressions WHERE email = $1", [row.to_email.toLowerCase()])) {
    return { ok: false, reason: "suppressed" };
  }
  if (row.verify === "invalid") return { ok: false, reason: "invalid_email" };
  if (
    row.step > 0 &&
    ["replied", "meeting", "won", "lost", "suppressed"].includes(row.stage)
  ) {
    return { ok: false, reason: "stage_blocks_followup" };
  }
  if (!row.body.includes("/unsubscribe?")) return { ok: false, reason: "missing_optout" };

  const today = await one<{ n: number | string }>(
    "SELECT count(*)::int AS n FROM emails WHERE status = 'sent' AND sent_at::date = now()::date",
  );
  if (Number(today?.n ?? 0) >= dailySendCap()) return { ok: false, reason: "daily_cap" };

  const recent = await one(
    `SELECT 1 FROM emails e
     JOIN leads l ON l.id = e.lead_id
     WHERE l.domain = $1 AND e.status = 'sent' AND e.lead_id <> $2
       AND e.sent_at > now() - interval '30 days'`,
    [row.domain, row.lead_id],
  );
  if (recent) return { ok: false, reason: "domain_cooldown" };

  if (isDemoMode() && !testAllowlist().includes(row.to_email.toLowerCase())) {
    return { ok: false, reason: "demo_mode_block" };
  }

  return { ok: true, row };
}
