const BLOCKED = new Set([
  "linkedin.com",
  "facebook.com",
  "twitter.com",
  "x.com",
  "instagram.com",
  "youtube.com",
  "glassdoor.com",
  "indeed.com",
  "naukri.com",
  "crunchbase.com",
  "wikipedia.org",
  "medium.com",
  "quora.com",
  "reddit.com",
  "justdial.com",
  "clutch.co",
  "g2.com",
  "ambitionbox.com",
  "moneycontrol.com",
  "yourstory.com",
  "economictimes.indiatimes.com",
]);

// Second-level labels that are part of the public suffix.
const MULTI_PART = new Set([
  "co.in",
  "co.uk",
  "org.uk",
  "ac.in",
  "edu.in",
  "gov.in",
  "net.in",
  "com.au",
  "net.au",
  "co.nz",
  "co.jp",
  "com.sg",
  "com.br",
  "com.mx",
  "co.za",
]);

/** Normalise any URL to a root domain, or null when it is a directory/social site. */
export function rootDomain(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    const parts = host.split(".");
    if (parts.length < 2) return null;
    const lastTwo = parts.slice(-2).join(".");
    const root = MULTI_PART.has(lastTwo) && parts.length > 2 ? parts.slice(-3).join(".") : lastTwo;
    if (BLOCKED.has(root)) return null;
    return root;
  } catch {
    return null;
  }
}

/** Use the page title when it looks like a company name, else the domain label. */
export function guessName(title: string, domain: string): string {
  const cleaned = (title || "").split(/[|\-–:•]/)[0].trim();
  if (cleaned.length >= 2 && cleaned.length <= 60) return cleaned;
  const label = domain.split(".")[0];
  return label.charAt(0).toUpperCase() + label.slice(1);
}
