import { NextResponse } from "next/server";
import { resetDemoState } from "@/demo/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  let userId: string | undefined;
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && "userId" in body) {
      const value = (body as { userId?: unknown }).userId;
      if (typeof value === "string") userId = value;
    }
  } catch {
    // Тело необязательно: без него сброс выполняется к пользователю по умолчанию (Member).
  }

  try {
    const state = await resetDemoState(userId);
    return NextResponse.json({ ok: true, state }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[demo/reset] failed to reset demo state", error);
    return NextResponse.json(
      { ok: false, error: { code: "DEMO_STATE_ERROR", message: "Не удалось сбросить демо-состояние." } },
      { status: 500 },
    );
  }
}
