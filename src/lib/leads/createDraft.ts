import { one, q } from "../db";
import { draftEmail, footer } from "../ai/draftEmail";
import { logEvent } from "../events";
import { senderName } from "../env";

export type DraftOutcome =
  | {
      ok: true;
      emailId: string;
      subject: string;
      body: string;
      sourceUrl: string;
      fact: string;
      generatedBy: string;
    }
  | { ok: false; status: number; error: string; message: string };

/**
 * Resolve contact + fact, generate the message, validate it and store a draft.
 * Idempotent: UNIQUE(lead_id, step) plus an explicit existence check.
 */
export async function createDraft(
  leadId: string,
  step = 0,
  version = "A",
): Promise<DraftOutcome> {
  if (!Number.isInteger(step) || step < 0 || step > 2) {
    return { ok: false, status: 400, error: "validation", message: "step must be 0, 1 or 2" };
  }
  if (!["A", "B"].includes(version)) {
    return { ok: false, status: 400, error: "validation", message: "version must be A or B" };
  }

  const lead = await one<any>(
    `SELECT l.*, c.lead_type AS lead_type, c.industry AS campaign_industry
     FROM leads l LEFT JOIN campaigns c ON c.id = l.campaign_id
     WHERE l.id = $1`,
    [leadId],
  );
  if (!lead) return { ok: false, status: 404, error: "not_found", message: "Lead not found" };

  if (step > 0) {
    if (lead.stage !== "contacted") {
      return {
        ok: false,
        status: 409,
        error: "stage_blocks_followup",
        message: `Follow-ups need a lead in 'contacted'. This lead is '${lead.stage}'.`,
      };
    }
    const prior = await one<{ id: string }>(
      "SELECT id FROM emails WHERE lead_id = $1 AND step = $2 AND status = 'sent'",
      [leadId, step - 1],
    );
    if (!prior) {
      return {
        ok: false,
        status: 409,
        error: "previous_step_not_sent",
        message: "The previous step has not been sent yet.",
      };
    }
  }

  const existing = await one<{ id: string }>(
    "SELECT id FROM emails WHERE lead_id = $1 AND step = $2",
    [leadId, step],
  );
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: "exists",
      message: "A draft for this step already exists.",
    };
  }

  const contact = await one<any>(
    `SELECT * FROM contacts
     WHERE lead_id = $1 AND verify IN ('valid','role_based','risky','unverified')
     ORDER BY (role IS NOT NULL) DESC, (verify = 'valid') DESC, email ASC
     LIMIT 1`,
    [leadId],
  );
  if (!contact) {
    return {
      ok: false,
      status: 409,
      error: "no_contact",
      message: "No usable public contact. Enrich the lead or add one manually.",
    };
  }

  const fact = await one<any>(
    "SELECT * FROM research_facts WHERE lead_id = $1 ORDER BY fact ASC LIMIT 1",
    [leadId],
  );
  if (!fact) {
    return {
      ok: false,
      status: 409,
      error: "no_fact",
      message: "No source-backed fact. Enrich the lead first — drafts require a real fact.",
    };
  }

  const draft = await draftEmail({
    company: lead.company_name,
    industry: lead.industry ?? lead.campaign_industry ?? "",
    leadType: lead.lead_type ?? "hiring_partner",
    contactName: contact.name,
    contactRole: contact.role,
    fact: fact.fact,
    step,
    version,
  });

  const body = `${draft.body}\n\n${senderName()}${footer(contact.email)}`;

  const row = await one<{ id: string }>(
    `INSERT INTO emails (lead_id, contact_id, step, version, subject, body, fact_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (lead_id, step) DO NOTHING
     RETURNING id`,
    [leadId, contact.id, step, version, draft.subject, body, fact.id],
  );
  if (!row) {
    return { ok: false, status: 409, error: "exists", message: "A draft for this step already exists." };
  }

  await logEvent(leadId, "drafted", {
    emailId: row.id,
    step,
    version,
    generatedBy: draft.generatedBy,
  });

  return {
    ok: true,
    emailId: row.id,
    subject: draft.subject,
    body,
    sourceUrl: fact.source_url,
    fact: fact.fact,
    generatedBy: draft.generatedBy,
  };
}

export async function hasDraftForStep(leadId: string, step: number): Promise<boolean> {
  const row = await one("SELECT 1 FROM emails WHERE lead_id = $1 AND step = $2", [leadId, step]);
  return Boolean(row);
}

export async function markFollowupDrafted(leadId: string, step: number): Promise<void> {
  await q("UPDATE followups SET status = 'drafted' WHERE lead_id = $1 AND step = $2", [
    leadId,
    step,
  ]);
}
