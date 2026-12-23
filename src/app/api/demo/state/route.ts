import { NextResponse } from "next/server";
import { getDemoState } from "@/demo/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const state = await getDemoState();
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[demo/state] failed to load demo state", error);
    return NextResponse.json(
      { error: { code: "DEMO_STATE_ERROR", message: "Не удалось загрузить демо-состояние." } },
      { status: 500 },
    );
  }
}
