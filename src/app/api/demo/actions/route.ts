import { NextResponse } from "next/server";
import { demoActionSchema } from "@/demo/schemas";
import { performDemoAction } from "@/demo/store";
import type { DemoAction } from "@/demo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Некорректный формат запроса." } },
      { status: 400 },
    );
  }

  const parsed = demoActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_ACTION", message: "Некорректное действие." } },
      { status: 400 },
    );
  }

  try {
    const result = await performDemoAction(parsed.data as DemoAction);
    return NextResponse.json(result, {
      status: result.ok ? 200 : 422,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[demo/actions] failed to apply action", error);
    return NextResponse.json(
      { ok: false, error: { code: "DEMO_STATE_ERROR", message: "Не удалось сохранить изменение демо-состояния." } },
      { status: 500 },
    );
  }
}
