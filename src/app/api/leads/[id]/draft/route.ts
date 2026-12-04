import { NextResponse } from "next/server";
import { z } from "zod";
import { createDraft } from "@/lib/leads/createDraft";
import { fail, toErrorResponse } from "@/lib/api";

const Body = z.object({
  step: z.number().int().min(0).max(2).default(0),
  version: z.enum(["A", "B"]).default("A"),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = Body.safeParse((await req.json().catch(() => ({}))) ?? {});
    if (!parsed.success) {
      return fail(400, "validation", parsed.error.issues[0]?.message ?? "Invalid body");
    }

    const result = await createDraft(id, parsed.data.step, parsed.data.version);
    if (!result.ok) return fail(result.status, result.error, result.message);

    return NextResponse.json({
      emailId: result.emailId,
      subject: result.subject,
      source: result.sourceUrl,
      fact: result.fact,
      generatedBy: result.generatedBy,
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
