export type FitInput = {
  lead: { industry: string | null; summary: string | null; location: string | null };
  contacts: { role: string | null; verify: string }[];
  facts: { fact: string }[];
  targetIndustry: string;
  leadType: string;
};

export type FitReason = { points: number; reason: string };
export type FitResult = { score: number; reasons: FitReason[] };

/** Rule-based 0–100 with each contribution explained. No trained model. */
export function fitScore(input: FitInput): FitResult {
  let score = 0;
  const reasons: FitReason[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push({ points, reason });
  };

  const text = `${input.lead.summary ?? ""} ${input.lead.industry ?? ""}`.toLowerCase();

  if (input.targetIndustry && text.includes(input.targetIndustry.toLowerCase())) {
    add(25, "Matches the target industry");
  }
  if (input.facts.some((f) => f.fact.startsWith("is actively hiring"))) {
    add(25, "Public signs of active hiring");
  }
  if (input.facts.some((f) => f.fact.includes("funding"))) {
    add(15, "Recent funding announcement (growth signal)");
  }
  if (input.facts.some((f) => f.fact.includes("team size"))) {
    add(10, "Reports team size, so volume is estimable");
  }
  if (input.contacts.some((c) => c.role)) {
    add(15, "Relevant HR / talent contact found");
  }
  if (input.contacts.some((c) => c.verify === "valid")) {
    add(10, "Has a deliverable named-style email");
  } else if (input.contacts.length) {
    add(4, "Only a generic inbox available");
  }
  if (
    input.leadType === "corporate_training" &&
    /(it services|consulting|bank|fintech|gcc)/.test(text)
  ) {
    add(5, "Large-team profile fits training");
  }

  return { score: Math.min(100, score), reasons };
}
