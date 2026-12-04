import * as cheerio from "cheerio";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const ROLE_RE =
  /(head of (hr|people|talent|l&d|learning)|hr (head|manager|director)|talent acquisition|l&d|learning (and|&) development|chief (people|human)|recruit|campus|placement|training)/i;

const FACT_PATTERNS: [RegExp, string][] = [
  [/(we('| a)re hiring|open positions|join our team|careers)/i, "is actively hiring"],
  [/(raised|funding|series [a-d]|seed round)/i, "recently announced funding"],
  [/(launched|introducing|new product|now available)/i, "recently launched a product or feature"],
  [/(\d{2,5}\+?\s*(employees|engineers|team members))/i, "reports team size on its site"],
];

export type Extracted = {
  emails: { email: string; role?: string }[];
  facts: string[];
};

export function extract(html: string, domain: string): Extracted {
  const $ = cheerio.load(html);
  $("script,style,noscript").remove();
  const text = $("body").text().replace(/\s+/g, " ");

  const found = new Set<string>();
  $("a[href^='mailto:']").each((_, el) => {
    const href = ($(el).attr("href") ?? "").replace("mailto:", "").split("?")[0].trim().toLowerCase();
    if (href) found.add(href);
  });
  (text.match(EMAIL_RE) ?? []).forEach((e) => found.add(e.toLowerCase()));

  const emails = [...found]
    .filter((e) => e.endsWith("@" + domain) || e.endsWith("." + domain))
    .filter((e) => !/\.(png|jpe?g|svg|gif|webp)$/i.test(e))
    .map((email) => {
      const i = text.indexOf(email);
      const window = i >= 0 ? text.slice(Math.max(0, i - 120), i + 120) : "";
      return { email, role: ROLE_RE.test(window) ? "HR / Talent contact" : undefined };
    });

  const facts: string[] = [];
  const seen = new Set<string>();
  for (const [re, label] of FACT_PATTERNS) {
    const m = text.match(re);
    if (!m) continue;
    const i = text.indexOf(m[0]);
    const snippet = text
      .slice(Math.max(0, i - 60), Math.min(text.length, i + 120))
      .replace(/\s+/g, " ")
      .trim();
    const fact = `${label}: "${snippet}"`;
    if (seen.has(fact)) continue;
    seen.add(fact);
    facts.push(fact);
  }

  return { emails, facts: facts.slice(0, 3) };
}
