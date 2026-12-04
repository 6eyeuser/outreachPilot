type Robots = {
  isAllowed(url: string, userAgent?: string): boolean | undefined;
};

// robots-parser is CommonJS and ships no bundled type declarations we rely on.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const robotsParser: (url: string, robotsTxt: string) => Robots = require("robots-parser");

function userAgent(): string {
  return `OutreachPilotDemo/0.1 (+contact: ${process.env.SENDER_EMAIL ?? "you@example.com"})`;
}

const robotsCache = new Map<string, Robots | null>();

async function getRobots(origin: string): Promise<Robots | null> {
  if (robotsCache.has(origin)) return robotsCache.get(origin)!;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { "User-Agent": userAgent() },
      signal: AbortSignal.timeout(6000),
    });
    const robots = res.ok ? robotsParser(`${origin}/robots.txt`, await res.text()) : null;
    robotsCache.set(origin, robots);
    return robots;
  } catch {
    robotsCache.set(origin, null);
    return null;
  }
}

/** Fetch a public HTML page, or null when blocked, slow or non-HTML. */
export async function fetchPage(url: string): Promise<string | null> {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return null;
  }

  const robots = await getRobots(origin);
  if (robots && robots.isAllowed(url, userAgent()) === false) return null; // respect robots.txt

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": userAgent(), Accept: "text/html" },
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    if (!(res.headers.get("content-type") ?? "").includes("text/html")) return null;
    return (await res.text()).slice(0, 400_000);
  } catch {
    return null;
  }
}
