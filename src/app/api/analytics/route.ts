import { NextResponse } from "next/server";
import { getAnalytics } from "@/lib/analytics";
import { toErrorResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getAnalytics());
  } catch (e) {
    return toErrorResponse(e);
  }
}
