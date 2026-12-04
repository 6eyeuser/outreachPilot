import { rootDomain, guessName } from "./normalize";

export type Candidate = {
  name: string;
  domain: string;
  website: string;
  summary: string;
  source: string;
};

export type DiscoveryResult = {
  candidates: Candidate[];
  mode: "live" | "demo";
  queries: string[];
};

const DEMO_COMPANIES: { name: string; slug: string; summary: string }[] = [
  { name: "Aurora Pay", slug: "aurorapay", summary: "Payments orchestration for marketplaces and platforms." },
  { name: "Tallyline", slug: "tallyline", summary: "Reconciliation and ledger tooling for finance teams." },
  { name: "StackBridge", slug: "stackbridge", summary: "Cloud delivery partner with large engineering teams." },
  { name: "ClearSettle", slug: "clearsettle", summary: "Settlement infrastructure for small lenders." },
  { name: "LoopMetrics", slug: "loopmetrics", summary: "Risk analytics platform for digital lenders." },
  { name: "Vertex Labs", slug: "vertexlabs", summary: "Product engineering studio for fintech clients." },
];

/**
 * Search API when configured, otherwise a clearly labelled demo dataset so the
 * workflow can be walked end to end without keys. Demo domains use the reserved
 * .example.com suffix, so nothing is contactable by accident.
 */
export async function searchCompanies(
  industry: string,
  location?: string,
  limit = 20,
): Promise<DiscoveryResult> {
  const queries = [
    `${industry} companies ${location ?? ""}`.trim(),
    `top ${industry} startups ${location ?? ""}`.trim(),
    `${industry} companies hiring software engineers ${location ?? ""}`.trim(),
  ];

  const apiKey = process.env.SEARCH_API_KEY;
  const apiUrl = process.env.SEARCH_API_URL;

  if (!apiKey || !apiUrl) {
    return { candidates: demoCandidates(industry, location).slice(0, limit), mode: "demo", queries };
  }

  const seen = new Map<string, Candidate>();
  for (const queryText of queries) {
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q: queryText, num: 10 }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { organic?: { title?: string; link?: string; snippet?: string }[] };
      for (const r of data.organic ?? []) {
        if (!r.link) continue;
        const domain = rootDomain(r.link);
        if (!domain || seen.has(domain)) continue;
        seen.set(domain, {
          name: guessName(r.title ?? "", domain),
          domain,
          website: `https://${domain}`,
          summary: r.snippet ?? "",
          source: r.link,
        });
        if (seen.size >= limit) return { candidates: [...seen.values()], mode: "live", queries };
      }
    } catch {
      // A failed query should not abort the others.
    }
  }
  return { candidates: [...seen.values()], mode: "live", queries };
}

function demoCandidates(industry: string, location?: string): Candidate[] {
  return DEMO_COMPANIES.map((c) => ({
    name: c.name,
    domain: `${c.slug}.example.com`,
    website: `https://${c.slug}.example.com`,
    summary: c.summary,
    source: `demo://${c.slug}?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location ?? "")}`,
  }));
}
