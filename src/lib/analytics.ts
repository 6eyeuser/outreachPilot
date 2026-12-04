import { q } from "./db";

export type AnalyticsData = {
  funnel: { stage: string; n: number }[];
  totals: {
    leads: number;
    scored: number;
    sent: number;
    replies: number;
    meetings: number;
    suppressed: number;
  };
  byIndustry: { industry: string; sent: number; replied: number; meetings: number }[];
  byVersion: { version: string; sent: number; replied: number }[];
  byScore: { bucket: number; leads: number; engaged: number }[];
  note: string;
};

export async function getAnalytics(): Promise<AnalyticsData> {
  const funnel = await q<{ stage: string; n: number }>(
    "SELECT stage, count(*)::int AS n FROM leads GROUP BY stage",
  );

  const totals = await q<AnalyticsData["totals"]>(`
    SELECT
      (SELECT count(*)::int FROM leads) AS leads,
      (SELECT count(*)::int FROM leads WHERE fit_score IS NOT NULL) AS scored,
      (SELECT count(*)::int FROM emails WHERE step = 0 AND status = 'sent') AS sent,
      (SELECT count(*)::int FROM replies) AS replies,
      (SELECT count(*)::int FROM leads WHERE stage IN ('meeting','won')) AS meetings,
      (SELECT count(*)::int FROM leads WHERE stage = 'suppressed') AS suppressed
  `);

  const byIndustry = await q<AnalyticsData["byIndustry"][number]>(`
    WITH first_sent AS (
      SELECT DISTINCT lead_id FROM emails WHERE step = 0 AND status = 'sent'
    ), replied AS (
      SELECT DISTINCT lead_id FROM replies
    ), per_lead AS (
      SELECT l.id,
             coalesce(l.industry, 'Unknown') AS industry,
             (fs.lead_id IS NOT NULL) AS sent,
             (r.lead_id IS NOT NULL) AS replied,
             (l.stage IN ('meeting','won')) AS meeting
      FROM leads l
      LEFT JOIN first_sent fs ON fs.lead_id = l.id
      LEFT JOIN replied r ON r.lead_id = l.id
    )
    SELECT industry,
           count(*) FILTER (WHERE sent)::int AS sent,
           count(*) FILTER (WHERE replied)::int AS replied,
           count(*) FILTER (WHERE meeting)::int AS meetings
    FROM per_lead
    GROUP BY industry
    ORDER BY sent DESC, industry ASC
  `);

  const byVersion = await q<AnalyticsData["byVersion"][number]>(`
    SELECT e.version,
           count(*)::int AS sent,
           count(DISTINCT r.lead_id)::int AS replied
    FROM emails e
    LEFT JOIN replies r ON r.lead_id = e.lead_id
    WHERE e.step = 0 AND e.status = 'sent'
    GROUP BY e.version
    ORDER BY e.version
  `);

  const byScore = await q<AnalyticsData["byScore"][number]>(`
    SELECT (fit_score / 20) * 20 AS bucket,
           count(*)::int AS leads,
           count(*) FILTER (WHERE stage IN ('replied','meeting','won'))::int AS engaged
    FROM leads
    WHERE fit_score IS NOT NULL
    GROUP BY bucket
    ORDER BY bucket
  `);

  return {
    funnel,
    totals: totals[0] ?? {
      leads: 0,
      scored: 0,
      sent: 0,
      replies: 0,
      meetings: 0,
      suppressed: 0,
    },
    byIndustry,
    byVersion,
    byScore,
    note:
      "Reply and meeting rates are shown. Open rates are not tracked because they are unreliable.",
  };
}
