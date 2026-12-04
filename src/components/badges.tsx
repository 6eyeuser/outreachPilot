import { STAGE_LABELS, type Stage } from "@/lib/stages";

const STAGE_STYLES: Record<string, string> = {
  new: "bg-slate-100 text-slate-700 ring-slate-200",
  contacted: "bg-sky-50 text-sky-700 ring-sky-200",
  replied: "bg-amber-50 text-amber-800 ring-amber-200",
  meeting: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  won: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  lost: "bg-rose-50 text-rose-700 ring-rose-200",
  suppressed: "bg-zinc-900 text-zinc-100 ring-zinc-800",
};

export function StageBadge({ stage }: { stage: string }) {
  const label = STAGE_LABELS[stage as Stage] ?? stage;
  return <span className={`chip ${STAGE_STYLES[stage] ?? STAGE_STYLES.new}`}>{label}</span>;
}

const EMAIL_STYLES: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 ring-slate-200",
  approved: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  sent: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  failed: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function EmailStatusBadge({ status }: { status: string }) {
  return (
    <span className={`chip ${EMAIL_STYLES[status] ?? EMAIL_STYLES.draft}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

export function ScoreBadge({ score, reasons }: { score: number | null; reasons?: unknown }) {
  if (score === null || score === undefined) {
    return <span className="text-xs text-slate-400">Not scored</span>;
  }
  const tone =
    score >= 70
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : score >= 50
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : "bg-slate-100 text-slate-600 ring-slate-200";

  const list = Array.isArray(reasons)
    ? (reasons as { points: number; reason: string }[])
    : [];

  return (
    <span
      className={`chip font-mono ${tone}`}
      title={
        list.length
          ? list.map((r) => `+${r.points} ${r.reason}`).join("\n")
          : "No reasons recorded yet"
      }
    >
      {score}
      {list.length > 0 && <span className="text-[10px] opacity-60">/100</span>}
    </span>
  );
}

export function FactCount({ n }: { n: number }) {
  return (
    <span className={`chip ${n > 0 ? "bg-slate-100 text-slate-700 ring-slate-200" : "bg-white text-slate-400 ring-slate-200"}`}>
      {n} fact{n === 1 ? "" : "s"}
    </span>
  );
}
