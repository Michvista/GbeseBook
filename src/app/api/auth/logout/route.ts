import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { getSession } from "@/lib/server/session";

export const runtime = "nodejs";

export async function POST() {
  try {
    const session = await getSession();
    session.destroy();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
