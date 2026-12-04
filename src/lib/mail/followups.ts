import { q } from "../db";

export const FOLLOWUP_DAYS = [3, 10]; // step 1 at +3d, step 2 at +10d from the first send

export async function scheduleFollowups(leadId: string): Promise<void> {
  await q(
    `INSERT INTO followups (lead_id, step, due_at) VALUES
       ($1, 1, now() + interval '3 days'),
       ($1, 2, now() + interval '10 days')
     ON CONFLICT (lead_id, step) DO NOTHING`,
    [leadId],
  );
}

export async function cancelFollowups(leadId: string): Promise<void> {
  await q(
    "UPDATE followups SET status = 'cancelled' WHERE lead_id = $1 AND status = 'pending'",
    [leadId],
  );
}
