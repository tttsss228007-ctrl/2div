import { expect, test } from "@playwright/test";
import {
  dialog,
  eventCard,
  expectNoPageIssues,
  getState,
  openApp,
  postAction,
  resetDemo,
  sidebar,
  switchPersona,
  toast,
  trackPageIssues,
} from "./helpers";

const MEMBER_DISCORD_ID = "639405872130495867";

function notificationsPanel(page: import("@playwright/test").Page) {
  return page.locator('div[id][aria-label="Уведомления"]');
}

test.describe("Оболочка: поиск, уведомления, профиль и демо-переключатель", () => {
  test.beforeEach(async ({ request }) => {
    await resetDemo(request);
  });

  test("поиск открывается по Ctrl+K и кнопке, ищет по видимым ивентам, поддерживает клавиатуру и фильтры", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    // Ctrl+K открывает оверлей поиска и фокусирует поле запроса.
    await page.keyboard.press("Control+k");
    let search = dialog(page, "Поиск по ивентам");
    await expect(search).toBeVisible();
    const input = search.getByRole("combobox", { name: "Поисковый запрос" });
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(11);
    await expect(search).toContainText("Найдено: 11");

    // Поиск по названию: Enter открывает найденный ивент в афише.
    await input.fill("Valorant");
    await expect(search.locator("#search-option-ev-valorant")).toHaveAttribute("aria-selected", "true");
    await input.press("Enter");
    await expect(search).toBeHidden();
    await expect(page).toHaveURL(/\/events\?event=ev-valorant$/);
    await expect(eventCard(page, "ev-valorant")).toHaveAttribute("data-expanded", "true");
    await expect(page.locator("#event-panel-ev-valorant")).toBeVisible();

    // Кнопка в шапке открывает поиск заново; состояние прошлого запроса сброшено.
    await page.getByRole("button", { name: "Открыть поиск по ивентам" }).click();
    search = dialog(page, "Поиск по ивентам");
    await expect(search).toBeVisible();
    const input2 = search.getByRole("combobox", { name: "Поисковый запрос" });
    await expect(input2).toHaveValue("");
    await expect(input2).toBeFocused();

    // Запрос «квиз» оставляет только новогодний квиз.
    await input2.fill("квиз");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(1);
    await expect(search.locator("#search-option-ev-quiz")).toBeVisible();
    await input2.fill("");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(11);

    const optionIds = async (): Promise<string[]> =>
      search
        .locator('#search-results [role="option"]')
        .evaluateAll((nodes) => nodes.map((node) => node.id.replace("search-option-", "")));

    // Категория → статус.
    await search.getByLabel("Категория").selectOption("cat-tournaments");
    expect((await optionIds()).slice().sort()).toEqual([
      "ev-chess",
      "ev-dota",
      "ev-lan",
      "ev-valorant",
    ]);
    await search.getByLabel("Статус").selectOption("COMPLETED");
    expect(await optionIds()).toEqual(["ev-dota"]);
    await expect(search).toContainText("Найдено: 1");
    await search.getByLabel("Статус").selectOption("ALL");
    await search.getByLabel("Категория").selectOption("ALL");

    // Автор: только ивенты Артёма.
    await search.getByLabel("Автор").selectOption("u-owner");
    expect((await optionIds()).slice().sort()).toEqual([
      "ev-anniversary",
      "ev-lan",
      "ev-meetup",
      "ev-quiz",
    ]);
    await search.getByLabel("Автор").selectOption("ALL");

    // Окно активности: результат совпадает с расчётом по lastActivityAt из состояния.
    const state = await getState(request);
    for (const days of ["30", "7"] as const) {
      const windowMs = Number(days) * 86_400_000;
      const now = Date.now();
      const expected = state.events
        .filter((event) => now - new Date(event.lastActivityAt).getTime() <= windowMs)
        .sort(
          (a, b) =>
            new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime(),
        )
        .map((event) => event.id);
      await search.getByLabel("Активность").selectOption(days);
      expect(await optionIds()).toEqual(expected);
      expect(expected.length).toBeLessThan(11);
    }

    // Сброс всех фильтров и навигация стрелками.
    await search.getByRole("button", { name: "Сбросить всё" }).click();
    await expect(input2).toHaveValue("");
    await expect(search.getByLabel("Категория")).toHaveValue("ALL");
    await expect(search.getByLabel("Статус")).toHaveValue("ALL");
    await expect(search.getByLabel("Автор")).toHaveValue("ALL");
    await expect(search.getByLabel("Активность")).toHaveValue("ALL");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(11);

    const allOptions = await optionIds();
    const sortedByActivity = state.events
      .slice()
      .sort(
        (a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime(),
      )
      .map((event) => event.id);
    expect(allOptions).toEqual(sortedByActivity);

    await expect(input2).toHaveAttribute("aria-activedescendant", `search-option-${allOptions[0]}`);
    await input2.press("ArrowDown");
    await expect(input2).toHaveAttribute("aria-activedescendant", `search-option-${allOptions[1]}`);
    await expect(search.locator(`#search-option-${allOptions[1]}`)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await input2.press("ArrowUp");
    await expect(input2).toHaveAttribute("aria-activedescendant", `search-option-${allOptions[0]}`);
    await input2.press("Enter");
    await expect(search).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/events\\?event=${allOptions[0]}$`));
    await expect(eventCard(page, allOptions[0])).toHaveAttribute("data-expanded", "true");

    // Escape закрывает оверлей.
    await page.keyboard.press("Control+k");
    await expect(dialog(page, "Поиск по ивентам")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page, "Поиск по ивентам")).toBeHidden();

    expectNoPageIssues(issues);
  });

  test("поиск не показывает участнику чужие черновики, а администратору — показывает", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);

    // Даша создаёт свой черновик, после чего активным снова становится Никита.
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-dasha" })).status).toBe(200);
    const before = await getState(request);
    const created = await postAction(request, {
      type: "CREATE_EVENT",
      publish: false,
      input: {
        title: "Черновик Даши для проверки",
        description: "Секретный черновик, который не должен попасть в поиск другим участникам.",
        categoryId: "cat-tournaments",
        image: null,
        date: null,
        time: null,
        registrationEnabled: false,
        registrationLimit: null,
        registrationFields: [],
      },
    });
    expect(created.status).toBe(200);
    expect(created.body.ok).toBe(true);
    const createdEvent = created.body.state?.events.find(
      (event) => !before.events.some((previous) => previous.id === event.id),
    );
    expect(createdEvent).toBeTruthy();
    const draftId = createdEvent!.id;
    expect(createdEvent).toMatchObject({ status: "DRAFT", moderationState: "NONE", authorId: "u-dasha" });
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-member" })).status).toBe(200);

    // Участник: в афише 11 ивентов, чужого черновика нет ни в афише, ни в поиске.
    const visibleForMember = await getState(request);
    expect(visibleForMember.events.length).toBe(12);
    await openApp(page, "/events");
    await expect(page.locator("article[data-event-id]")).toHaveCount(11);
    await expect(eventCard(page, draftId)).toHaveCount(0);

    await page.keyboard.press("Control+k");
    let search = dialog(page, "Поиск по ивентам");
    await search.getByRole("combobox", { name: "Поисковый запрос" }).fill("Черновик Даши");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(0);
    await expect(search.getByText("Ничего не нашлось")).toBeVisible();
    await expect(search).toContainText("Найдено: 0");
    await page.keyboard.press("Escape");
    await expect(search).toBeHidden();

    // Администратор видит черновик и может открыть его из поиска.
    await switchPersona(page, "u-admin", "Лера");
    await page.getByRole("button", { name: "Открыть поиск по ивентам" }).click();
    search = dialog(page, "Поиск по ивентам");
    await search.getByRole("combobox", { name: "Поисковый запрос" }).fill("Черновик Даши");
    await expect(search.locator('#search-results [role="option"]')).toHaveCount(1);
    const option = search.locator(`#search-option-${draftId}`);
    await expect(option).toContainText("Черновик Даши для проверки");
    await expect(option).toContainText("Черновик");
    await option.click();
    await expect(search).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/events\\?event=${draftId}$`));
    const card = eventCard(page, draftId);
    await expect(card).toHaveAttribute("data-expanded", "true");
    await expect(card).toContainText("Черновик Даши для проверки");
    await expect(card).toContainText("Даша");
    await expect(card).not.toContainText("Вы организатор");
    await expect(page.locator(`#event-panel-${draftId}`)).toBeVisible();

    expectNoPageIssues(issues);
  });

  test("уведомления: переход по непрочитанному, отметка о прочтении и «Прочитать все»", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    const bell = page.getByRole("button", { name: "Уведомления, непрочитанных: 2" });
    await expect(bell).toBeVisible();
    await bell.click();

    const panel = notificationsPanel(page);
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("2 новых");
    await expect(panel.locator('button:has-text("Прочитать все")')).toBeEnabled();
    await expect(panel.getByRole("button").filter({ hasText: /./ })).toHaveCount(5);
    await expect(panel.locator('[aria-label="Непрочитанное"]')).toHaveCount(2);

    // Переход по непрочитанному уведомлению о комментарии открывает кооп-вечер и отмечает прочтение.
    await panel.getByRole("button", { name: /Новый комментарий в вашем ивенте/ }).click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/events\?event=ev-coop$/);
    await expect(eventCard(page, "ev-coop")).toHaveAttribute("data-expanded", "true");

    const bellOne = page.getByRole("button", { name: "Уведомления, непрочитанных: 1" });
    await expect(bellOne).toBeVisible();
    let state = await getState(request);
    expect(state.notifications.find((item) => item.id === "n-1")?.readAt).toBeTruthy();
    expect(state.notifications.find((item) => item.id === "n-2")?.readAt).toBeNull();

    // Второе непрочитанное уведомление ведёт к ивенту на модерации.
    await bellOne.click();
    await expect(panel).toContainText("1 новых");
    await expect(panel.locator('[aria-label="Непрочитанное"]')).toHaveCount(1);
    await panel.getByRole("button", { name: /Ивент отправлен на модерацию/ }).click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/events\?event=ev-competition$/);
    await expect(eventCard(page, "ev-competition")).toHaveAttribute("data-expanded", "true");
    await expect(page.locator("#event-panel-ev-competition")).toBeVisible();

    const bellZero = page.getByRole("button", { name: "Уведомления", exact: true });
    await expect(bellZero).toBeVisible();
    state = await getState(request);
    expect(state.notifications.find((item) => item.id === "n-1")?.readAt).toBeTruthy();
    expect(state.notifications.find((item) => item.id === "n-2")?.readAt).toBeTruthy();

    // Когда непрочитанных нет, «Прочитать все» выключена, а уведомление без ивента не меняет URL.
    await bellZero.click();
    await expect(panel).toBeVisible();
    await expect(panel.locator('button:has-text("Прочитать все")')).toBeDisabled();
    await expect(panel.locator('[aria-label="Непрочитанное"]')).toHaveCount(0);
    await panel.getByRole("button", { name: /Добро пожаловать в демо-режим/ }).click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/events\?event=ev-competition$/);

    // После сброса демо-данных «Прочитать все» отмечает оба непрочитанных.
    await resetDemo(request);
    await page.reload();
    await expect(page.locator("#event-panel-ev-competition")).toBeVisible();
    const freshBell = page.getByRole("button", { name: "Уведомления, непрочитанных: 2" });
    await freshBell.click();
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("2 новых");
    await panel.locator('button:has-text("Прочитать все")').click();
    await expect(panel.locator('[aria-label="Непрочитанное"]')).toHaveCount(0);
    await expect(panel.locator('button:has-text("Прочитать все")')).toBeDisabled();
    await expect(page.getByRole("button", { name: "Уведомления", exact: true })).toBeVisible();

    state = await getState(request);
    const mine = state.notifications.filter((item) => item.userId === "u-member");
    expect(mine).toHaveLength(4);
    expect(mine.every((item) => item.readAt)).toBe(true);
    // Чужие уведомления не затронуты.
    expect(
      state.notifications.filter((item) => item.userId === "u-admin" && !item.readAt),
    ).toHaveLength(2);

    expectNoPageIssues(issues);
  });

  test("отключение уведомлений в профиле показывает предупреждение и останавливает новые уведомления", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/profile");
    await expect(page.locator("main h1")).toHaveText("Никита");

    const notifSwitch = page.getByRole("switch", { name: "Уведомления сообщества" });
    await expect(notifSwitch).toHaveAttribute("aria-checked", "true");
    await notifSwitch.click();
    await expect(toast(page, "Уведомления отключены")).toBeVisible();
    await expect(notifSwitch).toHaveAttribute("aria-checked", "false");
    await expect(page.locator("main")).toContainText("Отключены");

    let state = await getState(request);
    expect(state.users.find((user) => user.id === "u-member")?.notificationsEnabled).toBe(false);
    expect(
      state.auditLog.some(
        (entry) =>
          entry.action === "USER_NOTIFICATIONS_UPDATED" &&
          entry.actorId === "u-member" &&
          entry.changes.some((change) => change.to === "Отключены"),
      ),
    ).toBe(true);

    // Колокольчик показывает предупреждение о выключенных уведомлениях.
    await page.getByRole("button", { name: "Уведомления, непрочитанных: 2" }).click();
    const panel = notificationsPanel(page);
    await expect(panel).toBeVisible();
    await expect(
      panel.getByText("Уведомления отключены в профиле — новые записи приходить не будут."),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    // Даша комментирует ивент Никиты, пока уведомления выключены — запись не создаётся.
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-dasha" })).status).toBe(200);
    expect(
      (
        await postAction(request, {
          type: "ADD_COMMENT",
          eventId: "ev-coop",
          body: "Комментарий при выключенных уведомлениях",
        })
      ).status,
    ).toBe(200);
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-member" })).status).toBe(200);

    state = await getState(request);
    let memberNotifications = state.notifications.filter((item) => item.userId === "u-member");
    expect(memberNotifications).toHaveLength(4);
    expect(
      memberNotifications.some((item) => item.body.includes("Комментарий при выключенных уведомлениях")),
    ).toBe(false);

    // Включаем уведомления обратно — следующее событие снова создаёт запись.
    await page.reload();
    const notifSwitchReloaded = page.getByRole("switch", { name: "Уведомления сообщества" });
    await expect(notifSwitchReloaded).toHaveAttribute("aria-checked", "false");
    await notifSwitchReloaded.click();
    await expect(toast(page, "Уведомления включены")).toBeVisible();
    await expect(notifSwitchReloaded).toHaveAttribute("aria-checked", "true");

    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-dasha" })).status).toBe(200);
    expect(
      (
        await postAction(request, {
          type: "ADD_COMMENT",
          eventId: "ev-coop",
          body: "Комментарий после включения уведомлений",
        })
      ).status,
    ).toBe(200);
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-member" })).status).toBe(200);

    state = await getState(request);
    memberNotifications = state.notifications.filter((item) => item.userId === "u-member");
    expect(memberNotifications).toHaveLength(5);
    const newest = memberNotifications.find(
      (item) => item.title === "Новый комментарий" && item.eventId === "ev-coop" && !item.readAt,
    );
    expect(newest?.body).toContain("Даша");
    expect(
      state.notifications.some(
        (item) => item.userId === "u-dasha" && item.title === "Комментарий удалён",
      ),
    ).toBe(false);

    await page.reload();
    await expect(page.getByRole("button", { name: "Уведомления, непрочитанных: 3" })).toBeVisible();

    expectNoPageIssues(issues);
  });

  test("профиль: биография, копирование Discord ID, смена роли и сброс демо-данных", async ({
    page,
    context,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openApp(page, "/profile");

    // Биография: отмена правки и сохранение.
    const initial = await getState(request);
    const initialBio = initial.users.find((user) => user.id === "u-member")!.bio;
    const bioArea = page.getByLabel("Биография");
    await expect(bioArea).toHaveValue(initialBio);
    const saveBio = page.getByRole("button", { name: "Сохранить биографию" });
    await expect(saveBio).toBeDisabled();
    await expect(page.getByText(`${initialBio.length} / 280`, { exact: true })).toBeVisible();

    await bioArea.fill("Новая биография для демо.");
    await expect(saveBio).toBeEnabled();
    await expect(page.getByText("25 / 280", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Отменить изменения" }).click();
    await expect(bioArea).toHaveValue(initialBio);
    await expect(saveBio).toBeDisabled();

    await bioArea.fill("Новая биография для демо.");
    await saveBio.click();
    await expect(toast(page, "Профиль обновлён")).toBeVisible();
    await expect(saveBio).toBeDisabled();
    await expect(page.getByText("Изменений нет")).toBeVisible();

    let state = await getState(request);
    expect(state.users.find((user) => user.id === "u-member")?.bio).toBe("Новая биография для демо.");
    expect(
      state.auditLog.some(
        (entry) => entry.action === "USER_PROFILE_UPDATED" && entry.actorId === "u-member",
      ),
    ).toBe(true);

    // Discord ID копируется в буфер обмена.
    await expect(page.getByTestId("profile-discord-id")).toHaveText(MEMBER_DISCORD_ID);
    await page.getByRole("button", { name: "Копировать" }).click();
    await expect(page.getByRole("button", { name: "Скопировано" })).toBeVisible();
    await expect(toast(page, "Discord ID скопирован")).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(MEMBER_DISCORD_ID);

    // Смена демо-профиля прямо со страницы профиля.
    const profileSelect = page.locator('main select[aria-label="Демо-профиль"]');
    await expect(profileSelect).toHaveValue("u-member");
    await profileSelect.selectOption("u-owner");
    await expect(toast(page, "Вы смотрите как Артём")).toBeVisible();
    await expect(page.locator("main h1")).toHaveText("Артём");
    await expect(page.locator("main")).toContainText("Текущая роль: владелец");
    await expect(page.locator("main").getByRole("link", { name: "Администрирование" })).toBeVisible();
    await expect(sidebar(page).locator('select[aria-label="Демо-профиль"]')).toHaveValue("u-owner");
    await expect(bioArea).toHaveValue(initial.users.find((user) => user.id === "u-owner")!.bio);

    // Сброс демо-данных из сайдбара сохраняет активный профиль, но возвращает данные к сиду.
    expect(
      (
        await postAction(request, {
          type: "ADD_COMMENT",
          eventId: "ev-meetup",
          body: "Временный комментарий перед сбросом",
        })
      ).status,
    ).toBe(200);
    expect((await getState(request)).comments).toHaveLength(16);

    await sidebar(page).getByRole("button", { name: "Сбросить демо" }).click();
    const confirm = dialog(page, "Сбросить демо-данные?");
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText("Текущий демо-профиль сохранится.");
    await confirm.getByRole("button", { name: "Сбросить данные" }).click();
    await expect(confirm).toBeHidden();
    await expect(toast(page, "Демо-данные восстановлены")).toBeVisible();

    state = await getState(request);
    expect(state.comments).toHaveLength(15);
    expect(state.activeUserId).toBe("u-owner");
    expect(state.users.find((user) => user.id === "u-member")?.bio).toBe(initialBio);
    expect(state.users.find((user) => user.id === "u-owner")?.bio).toBe(
      initial.users.find((user) => user.id === "u-owner")!.bio,
    );
    await expect(page.locator("main h1")).toHaveText("Артём");
    await expect(sidebar(page).locator('select[aria-label="Демо-профиль"]')).toHaveValue("u-owner");

    expectNoPageIssues(issues);
  });

  test("меню профиля в шапке: переходы, смена роли и пункт администрирования", async ({ page }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/");

    const menuButton = page.getByRole("button", { name: "Меню профиля" });
    await menuButton.click();
    await expect(page.getByRole("button", { name: "Профиль и настройки" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Администрирование" })).toHaveCount(0);
    await expect(page.getByText("Сменить роль (демо)")).toBeVisible();

    // Переключение на администратора прямо из меню.
    await page.getByRole("button", { name: /Лера/ }).click();
    await expect(toast(page, "Вы смотрите как Лера")).toBeVisible();
    await expect(sidebar(page).locator('select[aria-label="Демо-профиль"]')).toHaveValue("u-admin");

    await menuButton.click();
    const adminItem = page.getByRole("button", { name: "Администрирование" });
    await expect(adminItem).toBeVisible();
    await adminItem.click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("main h1")).toHaveText("Администрирование");

    await menuButton.click();
    await page.getByRole("button", { name: "Профиль и настройки" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.locator("main h1")).toHaveText("Лера");

    expectNoPageIssues(issues);
  });
});
