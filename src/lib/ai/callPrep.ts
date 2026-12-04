import { grokJSON } from "./grok";

export type CallPrep = {
  summary: string;
  likely_needs: string[];
  likely_objections: { objection: string; honest_response: string }[];
  questions_to_ask: string[];
};

const SYSTEM = `You prepare a business development trainee for a discovery call. Use only the provided data.
Do not invent facts about the company. Responses to objections must be honest and avoid unverifiable promises.
Output JSON: {"summary": string, "likely_needs": string[], "likely_objections": [{"objection": string, "honest_response": string}], "questions_to_ask": string[]}`;

export function callPrep(lead: object, facts: string[]): Promise<CallPrep> {
  return grokJSON<CallPrep>(
    SYSTEM,
    JSON.stringify({ lead, facts }).slice(0, 6000),
  );
}
