export type Stage =
  | "new"
  | "contacted"
  | "replied"
  | "meeting"
  | "won"
  | "lost"
  | "suppressed";

export const STAGES: Stage[] = [
  "new",
  "contacted",
  "replied",
  "meeting",
  "won",
  "lost",
  "suppressed",
];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  won: "Won",
  lost: "Lost",
  suppressed: "Suppressed",
};

/** The one table of allowed transitions. Illegal moves are refused with 409. */
const allowed: Record<Stage, Stage[]> = {
  new: ["contacted", "suppressed", "lost"],
  contacted: ["replied", "lost", "suppressed"],
  replied: ["meeting", "lost", "suppressed", "contacted"],
  meeting: ["won", "lost", "suppressed"],
  won: [],
  lost: ["contacted"], // allow re-engagement later
  suppressed: [], // terminal
};

export function canMove(from: Stage, to: Stage): boolean {
  return allowed[from]?.includes(to) ?? false;
}

export function nextStages(from: Stage): Stage[] {
  return allowed[from] ?? [];
}

export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as string[]).includes(value);
}
