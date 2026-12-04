import { AppError } from "../errors";
import { hasGrok } from "../env";

const ENDPOINT = "https://api.x.ai/v1/chat/completions";

/** Ask Grok for JSON. The caller still validates the shape it needs. */
export async function grokJSON<T>(system: string, user: string, retries = 2): Promise<T> {
  if (!hasGrok()) {
    throw new AppError(
      "grok_not_configured",
      "XAI_API_KEY is not set. Add it to .env.local to enable Grok.",
    );
  }
  const model = process.env.GROK_MODEL;
  if (!model) {
    throw new AppError(
      "grok_model_missing",
      "GROK_MODEL is not set. Copy the model name from your xAI console.",
    );
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.XAI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          messages: [
            { role: "system", content: `${system}\nReturn ONLY valid JSON. No markdown fences.` },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!res.ok) {
        const body = (await res.text()).slice(0, 300);
        // Configuration and auth errors will not fix themselves on retry.
        if ([400, 401, 403, 404].includes(res.status)) {
          throw new AppError("grok_error", `Grok ${res.status}: ${body}`, 502);
        }
        throw new Error(`grok ${res.status}: ${body}`);
      }

      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const raw = (data.choices?.[0]?.message?.content ?? "").replace(/```json|```/g, "").trim();
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start === -1 || end === -1) throw new Error("grok returned no JSON object");
      return JSON.parse(raw.slice(start, end + 1)) as T;
    } catch (e) {
      if (e instanceof AppError) throw e;
      lastError = e;
      if (attempt === retries) break;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw new AppError(
    "grok_failed",
    `Grok did not return usable JSON: ${lastError instanceof Error ? lastError.message : "unknown error"}`,
    502,
  );
}
