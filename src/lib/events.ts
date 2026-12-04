import { q } from "./db";

export async function logEvent(
  leadId: string | null,
  type: string,
  payload: object = {},
): Promise<void> {
  await q("INSERT INTO events (lead_id, type, payload) VALUES ($1,$2,$3)", [
    leadId,
    type,
    JSON.stringify(payload),
  ]);
}
