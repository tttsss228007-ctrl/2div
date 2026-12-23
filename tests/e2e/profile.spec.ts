import { expect, test, type Page } from "@playwright/test";
import {
  eventCard,
  expectNoPageIssues,
  getState,
  openApp,
  postAction,
  resetDemo,
  toast,
  trackPageIssues,
} from "./helpers";

function statValue(page: Page, label: string) {
  return page
    .locator('section[aria-labelledby="profile-stats-heading"] dl > div')
    .filter({ has: page.locator("dt", { hasText: label }) })
    .locator("dd");
}

function registrationsSection(page: Page) {
  return page.locator('section[aria-labelledby="profile-registrations-heading"]');
}

function eventsSection(page: Page) {
  return page.locator('section[aria-labelledby="profile-events-heading"]');
}

test.describe("Профиль: активность, заявки, ивенты и права ролей", () => {
  test.beforeEach(async ({ request }) => {
    await resetDemo(request);
  });

  test("участник видит статистику, свою заявку и свои ивенты; ссылки открывают карточки в афише", async ({
    page,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/profile");

    await expect(page.locator("main h1")).toHaveText("Никита");
    await expect(page.locator("main")).toContainText("Профиль участника");
    await expect(page.locator("main")).toContainText("Участник");
    await expect(page.locator("main")).toContainText("@nikita · в сообществе с");
    await expect(page.locator("main").getByRole("link", { name: "Администрирование" })).toHaveCount(0);

    await expect(statValue(page, "Заявки")).toHaveText("1");
    await expect(statValue(page, "Организовано")).toHaveText("3");
    await expect(statValue(page, "Комментарии")).toHaveText("0");
    await expect(statValue(page, "Реакции")).toHaveText("2");

    // Мои заявки: только кооп-вечер, с номером заявки и метаданными ивента.
    const registrations = registrationsSection(page);
    await expect(registrations.getByRole("heading", { name: "Мои заявки" })).toBeVisible();
    await expect(registrations.locator("li")).toHaveCount(1);
    const registrationItem = registrations.locator("li").first();
    await expect(registrationItem).toContainText("Опубликован");
    await expect(registrationItem).toContainText("Заявка №1");
    await expect(registrationItem.getByRole("link", { name: "Кооп-вечер: прохождение Lethal Company" })).toHaveAttribute(
      "href",
      "/events?event=ev-coop",
    );
    await expect(registrationItem).toContainText("заявок 6 / 6 · комментариев 2 · реакций 6");
    await expect(registrationItem.getByRole("link", { name: "Открыть ивент" })).toHaveAttribute(
      "href",
      "/events?event=ev-coop",
    );

    // Мои ивенты: три ивента Никиты, свежие сверху, со статусами и модерацией.
    const events = eventsSection(page);
    await expect(events.getByRole("heading", { name: "Мои ивенты" })).toBeVisible();
    await expect(events.getByRole("link", { name: "Создать" })).toHaveAttribute("href", "/events/new");
    const eventItems = events.locator("li");
    await expect(eventItems).toHaveCount(3);
    await expect(eventItems.nth(0)).toContainText("Конкурс зимних скриншотов");
    await expect(eventItems.nth(0)).toContainText("Черновик");
    await expect(eventItems.nth(0)).toContainText("На модерации");
    await expect(eventItems.nth(1)).toContainText("Турнир по шахматам 5+0");
    await expect(eventItems.nth(1)).toContainText("Черновик");
    await expect(eventItems.nth(1)).not.toContainText("На модерации");
    await expect(eventItems.nth(2)).toContainText("Кооп-вечер: прохождение Lethal Company");
    await expect(eventItems.nth(2)).toContainText("Опубликован");
    await expect(eventItems.nth(2)).toContainText("Заявки 6 / 6 · комментариев 2 · реакций 6");

    // Переход из «Моей заявки» открывает развёрнутую карточку кооп-вечера.
    await registrationItem.getByRole("link", { name: "Открыть ивент" }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-coop$/);
    const coopCard = eventCard(page, "ev-coop");
    await expect(coopCard).toHaveAttribute("data-expanded", "true");
    await expect(coopCard).toContainText("Вы уже зарегистрированы");
    await expect(page.locator("#event-panel-ev-coop")).toContainText("Вы записаны");

    // Возврат в профиль и переход к черновику шахматного турнира.
    await openApp(page, "/profile");
    const chessItem = eventsSection(page)
      .locator("li")
      .filter({ hasText: "Турнир по шахматам 5+0" });
    await chessItem.getByRole("link", { name: "Открыть", exact: true }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-chess$/);
    const chessCard = eventCard(page, "ev-chess");
    await expect(chessCard).toHaveAttribute("data-expanded", "true");
    await expect(chessCard).toContainText("Турнир по шахматам 5+0");
    await expect(chessCard).toContainText("Вы организатор");
    await expect(page.locator("#event-panel-ev-chess")).toBeVisible();

    expectNoPageIssues(issues);
  });

  test("владелец и администратор: пустые заявки, ссылка в админку; сервер проверяет биографию", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);

    // Владелец: четыре организованных ивента, ни одной заявки.
    await resetDemo(request, "u-owner");
    await openApp(page, "/profile");
    await expect(page.locator("main h1")).toHaveText("Артём");
    await expect(page.locator("main").getByRole("link", { name: "Администрирование", exact: true })).toHaveAttribute("href", "/admin");
    await expect(statValue(page, "Заявки")).toHaveText("0");
    await expect(statValue(page, "Организовано")).toHaveText("4");
    await expect(statValue(page, "Комментарии")).toHaveText("3");
    await expect(statValue(page, "Реакции")).toHaveText("0");

    const ownerRegistrations = registrationsSection(page);
    await expect(ownerRegistrations.locator("li")).toHaveCount(0);
    await expect(ownerRegistrations.getByText("Вы пока никуда не записывались")).toBeVisible();
    await expect(ownerRegistrations.getByRole("link", { name: "Открыть афишу" })).toHaveAttribute("href", "/events");

    const ownerEvents = eventsSection(page);
    await expect(ownerEvents.locator("li")).toHaveCount(4);
    for (const title of [
      "Новогодний квиз сообщества",
      "Созвон-знакомство для новичков",
      "Летний киберспортивный лагерь",
      "Первый день сообщества",
    ]) {
      await expect(ownerEvents.locator("li").filter({ hasText: title })).toHaveCount(1);
    }
    await expect(ownerEvents.getByText("Отменён")).toBeVisible();
    await expect(ownerEvents.getByText("В архиве")).toBeVisible();
    await expect(ownerEvents.getByText("Черновик")).toHaveCount(0);

    // Сервер: биография длиннее 280 символов отклоняется, короткая сохраняется без пробелов по краям.
    const ownerState = await getState(request);
    const tooLong = await postAction(request, { type: "UPDATE_PROFILE", bio: "я".repeat(281) });
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.error?.code).toBe("VALIDATION_ERROR");
    expect(await getState(request)).toEqual(ownerState);

    const saved = await postAction(request, {
      type: "UPDATE_PROFILE",
      bio: "  Короткая биография владельца.  ",
    });
    expect(saved.status).toBe(200);
    let state = await getState(request);
    expect(state.users.find((user) => user.id === "u-owner")?.bio).toBe("Короткая биография владельца.");
    const bioAudit = state.auditLog
      .filter((entry) => entry.action === "USER_PROFILE_UPDATED" && entry.actorId === "u-owner")
      .at(-1);
    expect(bioAudit?.changes).toEqual([
      { field: "bio", from: expect.any(String), to: "Короткая биография владельца." },
    ]);

    // Администратор: три организованных ивента, одна заявка отсутствует, ссылка в админку есть.
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-admin" })).status).toBe(200);
    await page.reload();
    await expect(page.locator("main h1")).toHaveText("Лера");
    await expect(page.locator("main").getByRole("link", { name: "Администрирование", exact: true })).toHaveAttribute("href", "/admin");
    await expect(statValue(page, "Заявки")).toHaveText("0");
    await expect(statValue(page, "Организовано")).toHaveText("3");
    await expect(statValue(page, "Комментарии")).toHaveText("1");
    await expect(statValue(page, "Реакции")).toHaveText("0");
    await expect(registrationsSection(page).getByText("Вы пока никуда не записывались")).toBeVisible();
    await expect(eventsSection(page).locator("li")).toHaveCount(3);
    for (const title of [
      "Зимний турнир по Valorant",
      "Арт-баттл: космос",
      "Осенний турнир по Dota 2",
    ]) {
      await expect(eventsSection(page).locator("li").filter({ hasText: title })).toHaveCount(1);
    }

    // Участник: пустую биографию можно сохранить, после перезагрузки она остаётся пустой.
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-member" })).status).toBe(200);
    await page.reload();
    await expect(page.locator("main h1")).toHaveText("Никита");
    const bioArea = page.getByLabel("Биография");
    const initialBio = await bioArea.inputValue();
    expect(initialBio.length).toBeGreaterThan(0);
    await bioArea.fill("   ");
    await expect(page.getByText("0 / 280", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Сохранить биографию" }).click();
    await expect(toast(page, "Профиль обновлён")).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить биографию" })).toBeDisabled();
    state = await getState(request);
    expect(state.users.find((user) => user.id === "u-member")?.bio).toBe("");
    await page.reload();
    await expect(page.getByLabel("Биография")).toHaveValue("");
    await expect(page.getByText("0 / 280", { exact: true })).toBeVisible();

    expectNoPageIssues(issues);
  });
});
