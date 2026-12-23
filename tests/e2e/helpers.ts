import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import type { DemoAction, DemoState } from "../../src/demo/types";

export interface PageIssues {
  consoleErrors: string[];
  pageErrors: string[];
}

/** Собирает ошибки консоли и необработанные исключения страницы. */
export function trackPageIssues(page: Page): PageIssues {
  const issues: PageIssues = { consoleErrors: [], pageErrors: [] };
  page.on("console", (message) => {
    if (message.type() === "error") issues.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => {
    issues.pageErrors.push(error.message);
  });
  return issues;
}

export function expectNoPageIssues(issues: PageIssues): void {
  expect(issues.pageErrors, "Необработанные исключения на странице").toEqual([]);
  expect(issues.consoleErrors, "Ошибки в консоли браузера").toEqual([]);
}

/** Сбрасывает демо-состояние к сиду. userId сохраняет выбранный демо-профиль. */
export async function resetDemo(request: APIRequestContext, userId?: string): Promise<DemoState> {
  const response = await request.post("/api/demo/reset", {
    data: userId ? { userId } : {},
  });
  expect(response.status()).toBe(200);
  const payload = (await response.json()) as { ok: boolean; state: DemoState };
  expect(payload.ok).toBe(true);
  return payload.state;
}

export async function getState(request: APIRequestContext): Promise<DemoState> {
  const response = await request.get("/api/demo/state");
  expect(response.status()).toBe(200);
  return (await response.json()) as DemoState;
}

export async function postAction(
  request: APIRequestContext,
  action: DemoAction | Record<string, unknown>,
): Promise<{ status: number; body: { ok: boolean; error?: { code: string; message: string }; state?: DemoState } }> {
  const response = await request.post("/api/demo/actions", {
    data: action,
    headers: { "Content-Type": "application/json" },
  });
  const body = (await response.json()) as {
    ok: boolean;
    error?: { code: string; message: string };
    state?: DemoState;
  };
  return { status: response.status(), body };
}

/** Открывает страницу приложения и ждёт, пока оболочка загрузит демо-состояние. */
export async function openApp(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator("main h1").first()).toBeVisible();
}

export function sidebar(page: Page): Locator {
  return page.locator("aside").first();
}

/** Переключает демо-профиль через селектор в сайдбаре (десктопный вьюпорт). */
export async function switchPersona(page: Page, userId: string, expectedName: string): Promise<void> {
  const select = sidebar(page).locator('select[aria-label="Демо-профиль"]');
  await expect(select).toBeVisible();
  await select.selectOption(userId);
  await expect(sidebar(page).locator('select[aria-label="Демо-профиль"]')).toHaveValue(userId);
  await expect(page.getByText(`Вы смотрите как ${expectedName}`)).toBeVisible();
}

export function eventCard(page: Page, eventId: string): Locator {
  return page.locator(`article[data-event-id="${eventId}"]`);
}

export function eventToggle(page: Page, eventId: string): Locator {
  return page.locator(`[data-event-toggle="${eventId}"]`);
}

export async function expandEvent(page: Page, eventId: string): Promise<Locator> {
  const card = eventCard(page, eventId);
  if ((await card.getAttribute("data-expanded")) !== "true") {
    await eventToggle(page, eventId).click();
  }
  await expect(card).toHaveAttribute("data-expanded", "true");
  return card;
}

export function dialog(page: Page, name: string | RegExp): Locator {
  return page.getByRole("dialog", { name });
}

export function toast(page: Page, text: string | RegExp): Locator {
  return page.locator('[role="status"], [role="alert"]').filter({ hasText: text }).first();
}
