import { promises as dns } from "node:dns";

export type VerifyStatus = "valid" | "invalid" | "role_based" | "risky";

const ROLE_PREFIXES = [
  "info",
  "hello",
  "contact",
  "support",
  "sales",
  "admin",
  "office",
  "team",
  "hr",
  "careers",
  "learning",
  "placement",
];

/**
 * Syntax + MX only. Mailbox existence is not provable without probing, so we do
 * not: the app sends in small volumes and reacts to bounces instead.
 */
export async function verifyEmail(email: string): Promise<VerifyStatus> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
  const [local, domain] = email.split("@");
  if (!local || !domain) return "invalid";

  try {
    const mx = await dns.resolveMx(domain);
    if (!mx.length) return "invalid";
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? "";
    // A domain that does not resolve has no mailboxes. A transient resolver
    // failure should not silently discard a real lead.
    if (["ENOTFOUND", "ENODATA", "ENOTIMP"].includes(code)) return "invalid";
    return "risky";
  }

  if (ROLE_PREFIXES.includes(local.toLowerCase())) return "role_based";
  return "valid";
}
