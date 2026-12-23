import { expect, test } from "@playwright/test";
import {
  dialog,
  expectNoPageIssues,
  openApp,
  resetDemo,
  sidebar,
  trackPageIssues,
} from "./helpers";

test.describe("Навигация и оболочка", () => {
  test.beforeEach(async ({ request }) => {
    await resetDemo(request);
  });

  test("главная: приветствие, навигация и скрытый раздел администрации для участника", async ({
    page,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    await expect(page.locator("main h1")).toHaveText("С возвращением, Никита");
    const side = sidebar(page);
    await expect(side.getByRole("link", { name: "Главная" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Ивенты" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Аналитика" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Администрирование" })).toHaveCount(0);
    await expect(side.getByRole("link", { name: "Создать ивент" })).toBeVisible();

    await side.getByRole("link", { name: "Ивенты", exact: true }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.locator("main h1")).toHaveText("Ивенты");
    await expect(page.getByText("Показано 11 из 11 ивентов")).toBeVisible();

    await side.getByRole("link", { name: "Аналитика" }).click();
    await expect(page).toHaveURL(/\/analytics$/);
    await expect(page.locator("main h1")).toHaveText("Аналитика");

    expectNoPageIssues(issues);
  });

  test("подменю категорий у «Ивенты» открывается по наведению и ведёт к отфильтрованной афише", async ({
    page,
  }) => {
    await openApp(page, "/");
    const side = sidebar(page);

    const tournaments = side.getByRole("link", { name: /Турниры/ });
    await expect(tournaments).toBeHidden();

    await side.getByRole("link", { name: "Ивенты", exact: true }).hover();
    await expect(tournaments).toBeVisible();
    await expect(side.getByRole("link", { name: "Все ивенты" })).toBeVisible();

    await tournaments.click();
    await expect(page).toHaveURL(/\/events\?category=cat-tournaments$/);
    await expect(page.locator("main h1")).toHaveText("Ивенты");
    await expect(page.getByText("Показано 4 из 11 ивентов")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Турниры/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const ids = await page
      .locator("article[data-event-id]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-event-id")));
    expect(ids).toEqual(["ev-valorant", "ev-chess", "ev-dota", "ev-lan"]);
  });

  test("переключатель темы сохраняет выбор между перезагрузками", async ({ page }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Включить светлую тему" }).click();
    await expect(html).toHaveAttribute("data-theme", "light");
    const stored = await page.evaluate(() => window.localStorage.getItem("2div-theme"));
    expect(stored).toBe("light");
    await expect(page.getByRole("button", { name: "Включить тёмную тему" })).toBeVisible();

    await page.reload();
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(html).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: "Включить тёмную тему" }).click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    const storedAfter = await page.evaluate(() => window.localStorage.getItem("2div-theme"));
    expect(storedAfter).toBe("dark");

    expectNoPageIssues(issues);
  });

  test("несуществующий адрес показывает страницу 404 с возвратом на главную", async ({ page }) => {
    const response = await page.goto("/missing-page");
    expect(response?.status()).toBe(404);
    await expect(page.locator("main h1")).toHaveText("Страница не найдена");
    await page.getByRole("link", { name: "На главную", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("main h1")).toHaveText("С возвращением, Никита");
  });

  test("мобильная ширина: боковая панель скрыта, меню открывается и не создаёт горизонтальной прокрутки", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    await expect(page.locator("aside").first()).toBeHidden();
    const overflowHome = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowHome).toBeLessThanOrEqual(1);

    await page.getByRole("button", { name: "Открыть меню" }).click();
    const nav = dialog(page, "Навигация");
    await expect(nav).toBeVisible();
    await nav.getByRole("link", { name: "Ивенты", exact: true }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(nav).toBeHidden();
    await expect(page.locator("main h1")).toHaveText("Ивенты");

    const overflowEvents = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowEvents).toBeLessThanOrEqual(1);

    expectNoPageIssues(issues);
  });
});
