import { grokJSON } from "./grok";
import { hasGrok } from "../env";

export type Classification =
  | "interested"
  | "not_now"
  | "objection"
  | "unsubscribe"
  | "other";

export type ReplyClass = { classification: Classification; suggested_reply: string };

const SYSTEM = `Classify a reply to a B2B cold email and suggest a short, honest response (under 60 words).
Classes: interested, not_now, objection, unsubscribe, other.
Never make promises about outcomes. If the reply asks to stop, class is unsubscribe and suggested_reply is a one-line apology.
Output JSON: {"classification": string, "suggested_reply": string}`;

export async function classifyReply(snippet: string): Promise<ReplyClass> {
  if (!hasGrok()) return keywordClassify(snippet);
  try {
    const out = await grokJSON<{ classification?: string; suggested_reply?: string }>(
      SYSTEM,
      snippet.slice(0, 1500),
    );
    const allowed: Classification[] = [
      "interested",
      "not_now",
      "objection",
      "unsubscribe",
      "other",
    ];
    const classification = allowed.includes(out.classification as Classification)
      ? (out.classification as Classification)
      : keywordClassify(snippet).classification;
    return {
      classification,
      suggested_reply: (out.suggested_reply ?? "").slice(0, 800),
    };
  } catch {
    return keywordClassify(snippet);
  }
}

/** Deterministic fallback so the loop still works without an API key. */
export function keywordClassify(snippet: string): ReplyClass {
  const text = snippet.toLowerCase();

  if (/(unsubscribe|remove me|stop emailing|don'?t contact|take me off)/.test(text)) {
    return {
      classification: "unsubscribe",
      suggested_reply: "Apologies for the interruption — you won't hear from me again.",
    };
  }
  if (/(interested|let'?s talk|schedule|set up a call|happy to chat|sounds good|next week)/.test(text)) {
    return {
      classification: "interested",
      suggested_reply: "Thanks for getting back to me. Would Tuesday or Thursday afternoon work for a 15-minute call?",
    };
  }
  if (/(not now|later|next quarter|next year|too busy|revisit|circle back)/.test(text)) {
    return {
      classification: "not_now",
      suggested_reply: "Understood — I'll check back in a couple of months. Happy to leave it with you until then.",
    };
  }
  if (/(budget|expensive|already have|not a fit|no need|in-house)/.test(text)) {
    return {
      classification: "objection",
      suggested_reply: "That's fair. Would it help if I shared a short outline of how teams in a similar position use this, so you can judge the fit?",
    };
  }
  return { classification: "other", suggested_reply: "" };
}
