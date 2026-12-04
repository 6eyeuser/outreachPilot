import { createHmac } from "node:crypto";
import { grokJSON } from "./grok";
import { hasGrok, appBaseUrl, senderName } from "../env";
import { AppError } from "../errors";

export function unsubscribeLink(email: string): string {
  const secret = process.env.UNSUBSCRIBE_SECRET;
  if (!secret) throw new AppError("unsubscribe_not_configured", "UNSUBSCRIBE_SECRET is not set");
  const sig = createHmac("sha256", secret).update(email.toLowerCase()).digest("hex").slice(0, 24);
  return `${appBaseUrl()}/unsubscribe?e=${encodeURIComponent(email)}&s=${sig}`;
}

export function footer(email: string): string {
  return `\n\n—\nIf this isn't relevant, you can opt out here and I won't contact you again: ${unsubscribeLink(email)}`;
}

export function hasOptout(body: string): boolean {
  return body.includes("/unsubscribe?");
}

const SYSTEM = `You write short, honest B2B cold emails for a business development trainee.
Rules:
- 90 words or fewer in the body. Plain text. No emojis, no hype words.
- Mention exactly ONE fact from the provided facts, naturally. Do not invent any other facts, numbers or claims.
- State one clear, modest ask (a 15-minute call).
- Do not promise outcomes, placements or salaries.
- Do not include a signature or unsubscribe line (added by the system).
Output JSON: {"subject": string, "body": string}`;

const STEP_GUIDE = [
  "First outreach.",
  "Short follow-up, add a new angle, one sentence of context.",
  "Final polite note, no pressure.",
];

export type Draft = { subject: string; body: string; generatedBy: "grok" | "local-template" };

export async function draftEmail(args: {
  company: string;
  industry: string;
  leadType: string;
  contactName?: string | null;
  contactRole?: string | null;
  fact: string;
  step: number;
  version: string;
}): Promise<Draft> {
  if (!hasGrok()) {
    const out = templateDraft(args);
    validate(out, args.fact);
    return { ...out, generatedBy: "local-template" };
  }

  const user = JSON.stringify({
    company: args.company,
    industry: args.industry,
    partnership_type: args.leadType,
    recipient_name: args.contactName ?? "unknown",
    recipient_role: args.contactRole ?? "unknown",
    fact: args.fact,
    step_guide: STEP_GUIDE[args.step] ?? "Follow-up.",
    sender_name: senderName(),
    variant: args.version === "A" ? "direct, ask first" : "question-led opening",
  });

  const out = await grokJSON<{ subject: string; body: string }>(SYSTEM, user);
  validate(out, args.fact);
  return {
    subject: out.subject.trim(),
    body: out.body.trim(),
    generatedBy: "grok",
  };
}

function firstName(name: string | null | undefined, company: string): string {
  const cleaned = (name ?? "").trim();
  if (cleaned) return cleaned.split(/\s+/)[0];
  return `${company.split(/\s+/)[0]} team`;
}

/** The quoted part of a stored fact, for a human-sounding sentence. */
function factQuote(fact: string): string {
  const idx = fact.indexOf(":");
  const tail = (idx >= 0 ? fact.slice(idx + 1) : fact).trim();
  return tail.replace(/^["“]|["”]$/g, "").trim();
}

function templateDraft(args: {
  company: string;
  industry: string;
  contactName?: string | null;
  fact: string;
  step: number;
}): { subject: string; body: string } {
  const hi = `Hi ${firstName(args.contactName, args.company)},`;
  const quote = factQuote(args.fact).slice(0, 240);

  if (args.step === 0) {
    return {
      subject: `Quick question about ${args.company}`,
      body: `${hi}

I came across ${args.company} while researching ${args.industry || "engineering"} teams, and one thing stood out:

"${quote}"

I run structured engineering upskilling programmes and wanted to ask whether a 15-minute call would be useful to see if there is a fit. Happy to keep it short.

Would next week work?`,
    };
  }

  if (args.step === 1) {
    return {
      subject: `Following up: ${args.company}`,
      body: `${hi}

A short follow-up on my note about ${args.company}. For context: "${quote}"

If engineering upskilling is on your radar, a 15-minute call is all I'd ask for. If it isn't, no problem at all.

Would next week work?`,
    };
  }

  return {
    subject: `Closing the loop, ${args.company}`,
    body: `${hi}

I'll leave it here after this note. One thing I had noticed: "${quote}"

If engineering upskilling becomes a priority later, I'd be glad to talk for 15 minutes. No pressure either way.

Thanks for your time.`,
  };
}

/** Reject outputs that invent claims, add links or read like spam. */
export function validate(out: { subject: string; body: string }, fact: string): void {
  const body = (out.body ?? "").trim();
  const subject = (out.subject ?? "").trim();
  const words = body.split(/\s+/).filter(Boolean).length;

  if (!subject || subject.length > 90) throw new AppError("bad_subject", "Subject is empty or too long");
  if (!body || words > 120) throw new AppError("draft_too_long", "Draft is longer than 120 words");
  if (/(guarantee|100%|best in class|act now|limited time)/i.test(body)) {
    throw new AppError("hype_language", "Draft contains hype language");
  }
  if (/https?:\/\/|www\./i.test(body)) {
    throw new AppError("unexpected_link", "Links may only come from the system footer");
  }

  // The only number the writer is allowed to introduce is the ask itself.
  const withoutAsk = body.replace(/15[-\s]minute/gi, "");
  if (/\d{2,}/.test(withoutAsk) && !/\d{2,}/.test(fact)) {
    throw new AppError("invented_number", "Draft contains a number that is not in the source fact");
  }
}
