/**
 * Small helpers around configuration. Nothing here reads a secret into the client.
 */

/** Demo mode is on unless explicitly turned off. Safer default for a portfolio demo. */
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

export function dailySendCap(): number {
  const n = Number(process.env.DAILY_SEND_CAP ?? 15);
  return Number.isFinite(n) && n > 0 ? n : 15;
}

export function testAllowlist(): string[] {
  return (process.env.TEST_ALLOWLIST ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function senderName(): string {
  return process.env.SENDER_NAME || "Your Name";
}

export function senderEmail(): string {
  return process.env.SENDER_EMAIL || "you@example.com";
}

export function appBaseUrl(): string {
  return (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function hasSearchApi(): boolean {
  return Boolean(process.env.SEARCH_API_KEY);
}

export function hasGrok(): boolean {
  return Boolean(process.env.XAI_API_KEY);
}

export function hasGmail(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}
