import { expect, test, type Page } from "@playwright/test";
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

const VALID_EVENT_INPUT = {
  title: "Проверка прав",
  description: "Описание для проверки прав доступа к созданию ивентов.",
  categoryId: "cat-tournaments",
  image: null,
  date: null,
  time: null,
  registrationEnabled: false,
  registrationLimit: null,
  registrationFields: [],
};

const VALID_CATEGORY = {
  id: null,
  name: "Тестовая категория",
  description: "",
  memberCanCreate: true,
  memberCanPublish: true,
  moderationRequired: false,
};

function adminTab(page: Page, tab: "moderation" | "users" | "categories" | "audit" | "settings") {
  return page.locator(`[data-admin-tab="${tab}"]`);
}

function categoryCard(page: Page, name: string) {
  return page
    .locator("main ul.grid > li.card")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
}

function userRow(page: Page, text: string) {
  return page.locator("tbody tr").filter({ hasText: text });
}

test.describe("Администрирование: доступ, модерация, статусы, роли, категории, журнал и настройки", () => {
  test("доступ по ролям: участник и администратор не видят настройки, сервер отклоняет запрещённые действия", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request);
    await openApp(page, "/admin");

    // Участник не видит раздел и получает отказ по прямой ссылке.
    await expect(page.locator("main h1")).toHaveText("Раздел доступен только администрации");
    await expect(page.locator("[data-admin-tab]")).toHaveCount(0);
    await page.getByRole("link", { name: "К ивентам" }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(eventCard(page, "ev-valorant")).toBeVisible();

    // Сервер: участник не может модерировать, менять роли, категории и настройки.
    const before = await getState(request);
    const memberModerate = await postAction(request, {
      type: "MODERATE_EVENT",
      eventId: "ev-competition",
      decision: "approve",
    });
    expect(memberModerate.status).toBe(422);
    expect(memberModerate.body.error?.code).toBe("FORBIDDEN");

    const memberRole = await postAction(request, {
      type: "SET_USER_ROLE",
      userId: "u-dasha",
      role: "ADMIN",
    });
    expect(memberRole.status).toBe(422);
    expect(memberRole.body.error?.code).toBe("FORBIDDEN");

    const memberCategory = await postAction(request, {
      type: "UPSERT_CATEGORY",
      category: VALID_CATEGORY,
    });
    expect(memberCategory.status).toBe(422);
    expect(memberCategory.body.error?.code).toBe("FORBIDDEN");

    const memberSettings = await postAction(request, {
      type: "UPDATE_SETTINGS",
      patch: { communityName: "Захват" },
    });
    expect(memberSettings.status).toBe(422);
    expect(memberSettings.body.error?.code).toBe("FORBIDDEN");

    expect(await getState(request)).toEqual(before);

    // Администратор видит четыре вкладки, но не «Настройки».
    await switchPersona(page, "u-admin", "Лера");
    await openApp(page, "/admin");
    await expect(page.locator("main h1")).toHaveText("Администрирование");
    await expect(page.locator("[data-admin-tab]")).toHaveCount(4);
    await expect(adminTab(page, "moderation")).toBeVisible();
    await expect(adminTab(page, "users")).toBeVisible();
    await expect(adminTab(page, "categories")).toBeVisible();
    await expect(adminTab(page, "audit")).toBeVisible();
    await expect(adminTab(page, "settings")).toHaveCount(0);

    await adminTab(page, "users").click();
    await expect(page).toHaveURL(/\/admin\?tab=users$/);
    await expect(page.locator("main h2")).toHaveText("Пользователи и роли");

    // Прямой заход на вкладку настроек под администратором закрыт.
    await openApp(page, "/admin?tab=settings");
    await expect(
      page.getByRole("heading", { level: 1, name: "Настройки доступны только владельцу", exact: true }),
    ).toBeVisible();
    await expect(adminTab(page, "settings")).toHaveCount(0);
    await page.getByRole("link", { name: "К модерации" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("main h2")).toHaveText("Очередь модерации");

    // Сервер: администратор не меняет настройки, владельца и собственную роль.
    const adminSettings = await postAction(request, {
      type: "UPDATE_SETTINGS",
      patch: { communityName: "Захват" },
    });
    expect(adminSettings.status).toBe(422);
    expect(adminSettings.body.error?.code).toBe("FORBIDDEN");

    const adminOwner = await postAction(request, {
      type: "SET_USER_ROLE",
      userId: "u-owner",
      role: "MEMBER",
    });
    expect(adminOwner.status).toBe(422);
    expect(adminOwner.body.error?.code).toBe("FORBIDDEN");

    const adminSelf = await postAction(request, {
      type: "SET_USER_ROLE",
      userId: "u-admin",
      role: "MEMBER",
    });
    expect(adminSelf.status).toBe(422);
    expect(adminSelf.body.error?.code).toBe("FORBIDDEN");

    // Владелец видит пятую вкладку с пометкой «владелец».
    await switchPersona(page, "u-owner", "Артём");
    await expect(page.locator("main h1")).toHaveText("Администрирование");
    await expect(page.locator("[data-admin-tab]")).toHaveCount(5);
    await expect(adminTab(page, "settings")).toContainText("владелец");
    await adminTab(page, "settings").click();
    await expect(page).toHaveURL(/\/admin\?tab=settings$/);
    await expect(page.locator("main h2")).toHaveText("Настройки платформы");

    // Сервер: владелец не назначает второго владельца и не меняет собственную роль.
    const ownerState = await getState(request);
    const ownerPromote = await postAction(request, {
      type: "SET_USER_ROLE",
      userId: "u-dasha",
      role: "OWNER",
    });
    expect(ownerPromote.status).toBe(422);
    expect(ownerPromote.body.error?.code).toBe("FORBIDDEN");

    const ownerSelf = await postAction(request, {
      type: "SET_USER_ROLE",
      userId: "u-owner",
      role: "ADMIN",
    });
    expect(ownerSelf.status).toBe(422);
    expect(ownerSelf.body.error?.code).toBe("FORBIDDEN");
    expect(await getState(request)).toEqual(ownerState);

    expectNoPageIssues(issues);
  });

  test("модерация: отклонение с комментарием уведомляет автора и показывает причину в карточке", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-admin");
    await openApp(page, "/admin");

    await expect(adminTab(page, "moderation")).toHaveAttribute("aria-selected", "true");
    await expect(adminTab(page, "moderation")).toContainText("1");
    await expect(page.locator("main h2")).toHaveText("Очередь модерации");
    await expect(page.getByText("Ожидают решения: 1")).toBeVisible();

    const item = page.locator("main ul > li.card").filter({ hasText: "Конкурс зимних скриншотов" });
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("Никита");
    await expect(item).toContainText("@nikita");
    await expect(item).toContainText("На модерации");
    await expect(item).toContainText("Конкурсы");
    await expect(item.getByRole("link", { name: "Карточка" })).toHaveAttribute(
      "href",
      "/events?event=ev-competition",
    );

    // Отклонение с комментарием: пустой комментарий не требуется, но текст передаётся автору.
    await item.getByRole("button", { name: "Отклонить" }).click();
    const rejectDialog = page.getByRole("dialog", { name: /^Отклонить ивент$/ });
    await expect(rejectDialog).toBeVisible();
    await expect(rejectDialog).toContainText("«Конкурс зимних скриншотов» вернётся автору в черновики");
    const note = rejectDialog.locator("#moderation-reject-note");
    await expect(note).toHaveValue("");
    await expect(rejectDialog).toContainText("0 / 300");
    await note.fill("Добавьте правила участия и уточните дату.");
    await expect(rejectDialog).toContainText("41 / 300");
    await rejectDialog.getByRole("button", { name: "Отклонить ивент" }).click();

    await expect(toast(page, "Ивент отклонён")).toBeVisible();
    await expect(rejectDialog).toBeHidden();
    await expect(page.getByText("На модерации ничего нет")).toBeVisible();
    await expect(page.getByText("Очередь пуста")).toBeVisible();

    let state = await getState(request);
    let competition = state.events.find((event) => event.id === "ev-competition")!;
    expect(competition.status).toBe("DRAFT");
    expect(competition.moderationState).toBe("REJECTED");
    expect(competition.moderationNote).toBe("Добавьте правила участия и уточните дату.");

    const rejectedAudit = state.auditLog.find((entry) => entry.action === "EVENT_REJECTED");
    expect(rejectedAudit).toMatchObject({
      actorId: "u-admin",
      entityType: "EVENT",
      entityId: "ev-competition",
      entityLabel: "Конкурс зимних скриншотов",
      details: "Добавьте правила участия и уточните дату.",
      result: "SUCCESS",
    });
    expect(rejectedAudit?.changes).toEqual([
      { field: "moderationState", from: "На модерации", to: "Отклонён" },
    ]);

    const authorNotification = state.notifications.find(
      (notification) => notification.userId === "u-member" && notification.title === "Ивент отклонён",
    );
    expect(authorNotification).toMatchObject({
      type: "moderation",
      eventId: "ev-competition",
      readAt: null,
    });
    expect(authorNotification?.body).toContain("Добавьте правила участия и уточните дату.");
    expect(
      state.notifications.filter(
        (notification) => notification.userId === "u-admin" && notification.title === "Ивент отклонён",
      ),
    ).toHaveLength(0);

    // Автор видит причину в карточке и может открыть редактирование.
    await switchPersona(page, "u-member", "Никита");
    await openApp(page, "/events?event=ev-competition");
    const card = eventCard(page, "ev-competition");
    await expect(card).toHaveAttribute("data-expanded", "true");
    await expect(card).toContainText("Черновик");
    await expect(card).toContainText("Отклонён");
    const panel = page.locator("#event-panel-ev-competition");
    await expect(panel).toContainText("Ивент отклонён модератором");
    await expect(panel).toContainText("Комментарий: Добавьте правила участия и уточните дату.");
    await expect(panel.getByRole("link", { name: "Редактировать" })).toHaveAttribute(
      "href",
      "/events/ev-competition/edit",
    );
    await expect(panel.getByRole("button", { name: "Регистрация после публикации" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Уведомления, непрочитанных: 3" })).toBeVisible();

    expectNoPageIssues(issues);
  });

  test("модерация: одобрение из очереди и из карточки публикует ивент и уведомляет автора", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-admin");
    await openApp(page, "/admin");

    // Одобрение из очереди модерации.
    await page.getByRole("button", { name: "Одобрить" }).click();
    await expect(toast(page, "Ивент одобрен и опубликован")).toBeVisible();
    await expect(page.getByText("На модерации ничего нет")).toBeVisible();

    let state = await getState(request);
    let competition = state.events.find((event) => event.id === "ev-competition")!;
    expect(competition.status).toBe("PUBLISHED");
    expect(competition.moderationState).toBe("APPROVED");
    expect(competition.moderationNote).toBeNull();
    expect(competition.publishedAt).toBeTruthy();

    const approvedAudit = state.auditLog.find((entry) => entry.action === "EVENT_APPROVED");
    expect(approvedAudit).toMatchObject({
      actorId: "u-admin",
      entityType: "EVENT",
      entityId: "ev-competition",
      result: "SUCCESS",
    });
    expect(approvedAudit?.changes).toEqual([
      { field: "moderationState", from: "На модерации", to: "Одобрен" },
      { field: "status", from: "Черновик", to: "Опубликован" },
    ]);

    const approvedNotification = state.notifications.find(
      (notification) => notification.userId === "u-member" && notification.title === "Ивент одобрен",
    );
    expect(approvedNotification).toMatchObject({
      type: "moderation",
      eventId: "ev-competition",
      readAt: null,
    });
    expect(approvedNotification?.body).toContain("«Конкурс зимних скриншотов» опубликован");
    expect(
      state.notifications.filter(
        (notification) => notification.userId === "u-admin" && notification.title === "Ивент одобрен",
      ),
    ).toHaveLength(0);

    // Отклонение прямо из развёрнутой карточки.
    await resetDemo(request, "u-admin");
    await openApp(page, "/events?event=ev-competition");
    const card = eventCard(page, "ev-competition");
    await expect(card).toHaveAttribute("data-expanded", "true");
    const panel = page.locator("#event-panel-ev-competition");
    await expect(panel).toContainText("Ивент на модерации");

    await panel.getByRole("button", { name: "Отклонить" }).click();
    const rejectDialog = page.getByRole("dialog", { name: /^Отклонить ивент\?$/ });
    await expect(rejectDialog).toContainText("вернётся автору в черновик с пометкой «Отклонён»");
    await rejectDialog.locator("#reject-note-ev-competition").fill("Не хватает правил участия.");
    await rejectDialog.getByRole("button", { name: "Отклонить ивент" }).click();
    await expect(toast(page, "Ивент отклонён")).toBeVisible();
    await expect(rejectDialog).toBeHidden();
    await expect(panel).toContainText("Ивент отклонён модератором");
    await expect(panel).toContainText("Комментарий: Не хватает правил участия.");
    await expect(card).toContainText("Отклонён");

    state = await getState(request);
    competition = state.events.find((event) => event.id === "ev-competition")!;
    expect(competition.status).toBe("DRAFT");
    expect(competition.moderationState).toBe("REJECTED");
    expect(competition.moderationNote).toBe("Не хватает правил участия.");
    expect(
      state.notifications.some(
        (notification) =>
          notification.userId === "u-member" &&
          notification.title === "Ивент отклонён" &&
          notification.body.includes("Не хватает правил участия."),
      ),
    ).toBe(true);

    // Одобрение из развёрнутой карточки.
    await resetDemo(request, "u-admin");
    await page.reload();
    await expect(card).toHaveAttribute("data-expanded", "true");
    await expect(panel).toContainText("Ивент на модерации");
    await panel.getByRole("button", { name: "Одобрить" }).click();
    await expect(toast(page, "Ивент одобрен и опубликован")).toBeVisible();
    await expect(panel).not.toContainText("Ивент на модерации");
    await expect(card).toContainText("Опубликован");

    state = await getState(request);
    competition = state.events.find((event) => event.id === "ev-competition")!;
    expect(competition.status).toBe("PUBLISHED");
    expect(competition.moderationState).toBe("APPROVED");
    expect(
      state.notifications.filter(
        (notification) => notification.userId === "u-member" && notification.title === "Ивент одобрен",
      ),
    ).toHaveLength(1);

    expectNoPageIssues(issues);
  });

  test("статусы ивента: завершение, архив и отмена с причиной уведомляют участников", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-admin");
    await openApp(page, "/events?event=ev-valorant");

    const card = eventCard(page, "ev-valorant");
    await expect(card).toHaveAttribute("data-expanded", "true");
    const panel = page.locator("#event-panel-ev-valorant");
    await expect(panel.getByRole("button", { name: "Заявки · 4" })).toBeVisible();
    await expect(panel.getByRole("link", { name: "Редактировать" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "В архив" })).toHaveCount(0);

    // Завершение ивента.
    await panel.getByRole("button", { name: "Завершить", exact: true }).click();
    let confirm = page.getByRole("dialog", { name: /^Завершить ивент\?$/ });
    await expect(confirm).toContainText("получит статус «Завершён»");
    await confirm.getByRole("button", { name: "Завершить", exact: true }).click();
    await expect(toast(page, "Ивент завершён")).toBeVisible();
    await expect(confirm).toBeHidden();
    await expect(card).toContainText("Завершён");
    await expect(panel.getByRole("button", { name: "Ивент завершён" })).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Редактировать" })).toBeVisible();
    expect(await panel.getByRole("button", { name: "Завершить", exact: true }).count()).toBe(0);

    let state = await getState(request);
    let valorant = state.events.find((event) => event.id === "ev-valorant")!;
    expect(valorant.status).toBe("COMPLETED");
    expect(valorant.completedAt).toBeTruthy();
    expect(valorant.archivedAt).toBeNull();

    const completedAudit = state.auditLog.find(
      (entry) => entry.action === "EVENT_COMPLETED" && entry.entityId === "ev-valorant",
    );
    expect(completedAudit).toMatchObject({
      actorId: "u-admin",
      entityId: "ev-valorant",
      entityLabel: "Зимний турнир по Valorant",
      details: null,
    });
    expect(completedAudit?.changes).toEqual([
      { field: "status", from: "Опубликован", to: "Завершён" },
    ]);

    const completedNotifications = state.notifications.filter(
      (notification) => notification.eventId === "ev-valorant" && notification.title === "Ивент завершён",
    );
    expect(completedNotifications.map((notification) => notification.userId).sort()).toEqual(
      ["u-dasha", "u-igor", "u-maxim", "u-sonya"],
    );
    for (const notification of completedNotifications) {
      expect(notification.body).toContain("«Зимний турнир по Valorant» завершён");
      expect(notification.readAt).toBeNull();
    }

    // Архивирование завершённого ивента.
    await panel.getByRole("button", { name: "В архив" }).click();
    confirm = page.getByRole("dialog", { name: /^Переместить ивент в архив\?$/ });
    await expect(confirm).toContainText("станет доступен только для чтения");
    await confirm.getByRole("button", { name: "В архив" }).click();
    await expect(toast(page, "Ивент перемещён в архив")).toBeVisible();
    await expect(confirm).toBeHidden();

    await expect(card).toContainText("В архиве");
    await expect(panel).toContainText(
      "Ивент в архиве. Комментарии, реакции и регистрация недоступны — карточка открыта только для чтения.",
    );
    await expect(panel.getByRole("button", { name: "Ивент в архиве", exact: true })).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Редактировать" })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "В архив", exact: true })).toHaveCount(0);
    const reactionButtons = panel.getByRole("group", { name: "Реакции на ивент" }).getByRole("button");
    await expect(reactionButtons).toHaveCount(5);
    for (let index = 0; index < 5; index += 1) {
      await expect(reactionButtons.nth(index)).toBeDisabled();
      await expect(reactionButtons.nth(index)).toHaveAttribute(
        "title",
        "Ивент в архиве — реакции недоступны",
      );
    }
    // Заявки остаются доступны для просмотра даже у архивного ивента.
    await expect(panel.getByRole("button", { name: "Заявки · 4" })).toBeVisible();

    state = await getState(request);
    valorant = state.events.find((event) => event.id === "ev-valorant")!;
    expect(valorant.status).toBe("ARCHIVED");
    expect(valorant.archivedAt).toBeTruthy();
    const archivedAudit = state.auditLog.find(
      (entry) => entry.action === "EVENT_ARCHIVED" && entry.entityId === "ev-valorant",
    );
    expect(archivedAudit).toMatchObject({ actorId: "u-admin" });
    expect(archivedAudit?.changes).toEqual([
      { field: "status", from: "Завершён", to: "В архиве" },
    ]);

    // Отмена опубликованного ивента с причиной.
    await resetDemo(request, "u-admin");
    await openApp(page, "/events?event=ev-meetup");
    const meetupCard = eventCard(page, "ev-meetup");
    const meetupPanel = page.locator("#event-panel-ev-meetup");
    await expect(meetupCard).toHaveAttribute("data-expanded", "true");
    await expect(meetupPanel.getByRole("button", { name: "Заявки · 2" })).toBeVisible();

    await meetupPanel.getByRole("button", { name: "Отменить", exact: true }).click();
    let cancelDialog = page.getByRole("dialog", { name: /^Отменить ивент\?$/ });
    await expect(cancelDialog).toContainText("получит статус «Отменён»");
    await cancelDialog.getByRole("button", { name: "Не отменять" }).click();
    await expect(cancelDialog).toBeHidden();
    expect((await getState(request)).events.find((event) => event.id === "ev-meetup")?.status).toBe(
      "PUBLISHED",
    );

    await meetupPanel.getByRole("button", { name: "Отменить", exact: true }).click();
    cancelDialog = page.getByRole("dialog", { name: /^Отменить ивент\?$/ });
    await cancelDialog.locator("#cancel-reason-ev-meetup").fill("Не набралось участников");
    await cancelDialog.getByRole("button", { name: "Отменить ивент", exact: true }).click();
    await expect(toast(page, "Ивент отменён")).toBeVisible();
    await expect(cancelDialog).toBeHidden();

    await expect(meetupCard).toContainText("Отменён");
    await expect(meetupPanel).toContainText("Ивент отменён");
    await expect(meetupPanel).toContainText("Причина: Не набралось участников");
    await expect(meetupPanel.getByRole("button", { name: "Ивент отменён" })).toBeDisabled();
    await expect(meetupPanel.getByRole("link", { name: "Редактировать" })).toHaveCount(0);
    await expect(meetupPanel.getByRole("button", { name: "В архив" })).toBeVisible();

    state = await getState(request);
    const meetup = state.events.find((event) => event.id === "ev-meetup")!;
    expect(meetup.status).toBe("CANCELLED");
    expect(meetup.cancelReason).toBe("Не набралось участников");
    expect(meetup.cancelledAt).toBeTruthy();

    const cancelledAudit = state.auditLog.find((entry) => entry.action === "EVENT_CANCELLED" && entry.entityId === "ev-meetup");
    expect(cancelledAudit).toMatchObject({
      actorId: "u-admin",
      details: "Не набралось участников",
    });
    expect(cancelledAudit?.changes).toEqual([
      { field: "status", from: "Опубликован", to: "Отменён" },
    ]);

    const cancelledNotifications = state.notifications.filter(
      (notification) => notification.eventId === "ev-meetup" && notification.title === "Ивент отменён",
    );
    expect(cancelledNotifications.map((notification) => notification.userId).sort()).toEqual([
      "u-kirill",
      "u-maxim",
    ]);
    for (const notification of cancelledNotifications) {
      expect(notification.body).toContain("Причина: Не набралось участников");
      expect(notification.type).toBe("event_status");
    }

    expectNoPageIssues(issues);
  });

  test("пользователи и роли: ограничения владельца и себя, смена роли с подтверждением и уведомлением", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-admin");
    await openApp(page, "/admin?tab=users");

    await expect(page.locator("main h2")).toHaveText("Пользователи и роли");
    await expect(page.getByText("Владелец: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("Администраторы: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("Участники: 6", { exact: true })).toBeVisible();

    // Администратор: владелец и собственная строка заблокированы.
    const ownerRow = userRow(page, "Артём");
    await expect(ownerRow).toContainText("Роль владельца изменить нельзя");
    await expect(ownerRow.locator("select")).toHaveCount(0);

    const selfRow = userRow(page, "Лера");
    await expect(selfRow).toContainText("Это вы");
    await expect(selfRow).toContainText("Нельзя изменить собственную роль");
    await expect(selfRow.locator("select")).toHaveCount(0);

    const dashaSelect = page.locator('select[data-user-role-select="u-dasha"]');
    await expect(dashaSelect).toHaveValue("MEMBER");
    expect(await dashaSelect.locator("option").allTextContents()).toEqual(["Участник", "Администратор"]);
    expect(await dashaSelect.locator("option").evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value))).toEqual([
      "MEMBER",
      "ADMIN",
    ]);

    // Повышение Даши до администратора.
    await dashaSelect.selectOption("ADMIN");
    let confirm = page.getByRole("dialog", { name: /^Изменить роль пользователя\?$/ });
    await expect(confirm).toContainText("Даша: Участник → Администратор.");
    await expect(confirm).toContainText("Пользователь получит уведомление и новый набор прав.");
    await confirm.getByRole("button", { name: "Изменить роль" }).click();
    await expect(toast(page, "Роль изменена")).toBeVisible();
    await expect(confirm).toBeHidden();
    await expect(dashaSelect).toHaveValue("ADMIN");
    await expect(page.getByText("Администраторы: 2", { exact: true })).toBeVisible();
    await expect(page.getByText("Участники: 5", { exact: true })).toBeVisible();

    let state = await getState(request);
    expect(state.users.find((user) => user.id === "u-dasha")?.role).toBe("ADMIN");
    const dashaNotification = state.notifications.find(
      (notification) => notification.userId === "u-dasha" && notification.title === "Ваша роль изменена",
    );
    expect(dashaNotification).toMatchObject({ type: "role", readAt: null, eventId: null });
    expect(dashaNotification?.body).toBe("Теперь вы — администратор.");
    expect(
      state.notifications.some(
        (notification) => notification.userId === "u-admin" && notification.title === "Ваша роль изменена",
      ),
    ).toBe(false);

    const roleAudit = state.auditLog.find(
      (entry) => entry.action === "USER_ROLE_CHANGED" && entry.entityId === "u-dasha",
    );
    expect(roleAudit).toMatchObject({ actorId: "u-admin", entityLabel: "Даша" });
    expect(roleAudit?.changes).toEqual([{ field: "role", from: "Участник", to: "Администратор" }]);

    // Сервер: администратор не может трогать владельца, себя или назначать владельца.
    const adminState = await getState(request);
    for (const payload of [
      { type: "SET_USER_ROLE", userId: "u-owner", role: "MEMBER" },
      { type: "SET_USER_ROLE", userId: "u-admin", role: "MEMBER" },
      { type: "SET_USER_ROLE", userId: "u-dasha", role: "OWNER" },
    ]) {
      const denied = await postAction(request, payload);
      expect(denied.status).toBe(422);
      expect(denied.body.error?.code).toBe("FORBIDDEN");
    }
    expect(await getState(request)).toEqual(adminState);

    // Владелец: собственная строка заблокирована, администратор и участник доступны.
    await switchPersona(page, "u-owner", "Артём");
    await expect(page.locator("main h2")).toHaveText("Пользователи и роли");
    const ownerSelfRow = userRow(page, "Артём");
    await expect(ownerSelfRow).toContainText("Это вы");
    await expect(ownerSelfRow).toContainText("Нельзя изменить собственную роль");
    await expect(ownerSelfRow.locator("select")).toHaveCount(0);

    const adminSelect = page.locator('select[data-user-role-select="u-admin"]');
    await expect(adminSelect).toHaveValue("ADMIN");
    await expect(adminSelect).toBeEnabled();
    await expect(dashaSelect).toHaveValue("ADMIN");

    // Понижение Даши обратно до участника владельцем.
    await dashaSelect.selectOption("MEMBER");
    confirm = page.getByRole("dialog", { name: /^Изменить роль пользователя\?$/ });
    await expect(confirm).toContainText("Даша: Администратор → Участник.");
    await confirm.getByRole("button", { name: "Изменить роль" }).click();
    await expect(toast(page, "Роль изменена")).toBeVisible();
    await expect(confirm).toBeHidden();
    await expect(dashaSelect).toHaveValue("MEMBER");
    await expect(page.getByText("Администраторы: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("Участники: 6", { exact: true })).toBeVisible();

    state = await getState(request);
    expect(state.users.find((user) => user.id === "u-dasha")?.role).toBe("MEMBER");
    expect(
      state.notifications.filter(
        (notification) => notification.userId === "u-dasha" && notification.title === "Ваша роль изменена",
      ),
    ).toHaveLength(2);
    expect(
      state.notifications.filter(
        (notification) => notification.userId === "u-dasha" && notification.body === "Теперь вы — участник.",
      ),
    ).toHaveLength(1);
    const demoteAudit = state.auditLog
      .filter((entry) => entry.action === "USER_ROLE_CHANGED" && entry.entityId === "u-dasha")
      .at(-1);
    expect(demoteAudit).toMatchObject({ actorId: "u-owner" });
    expect(demoteAudit?.changes).toEqual([{ field: "role", from: "Администратор", to: "Участник" }]);

    // Сервер: владелец не может назначить второго владельца или изменить себя.
    const ownerState = await getState(request);
    for (const payload of [
      { type: "SET_USER_ROLE", userId: "u-dasha", role: "OWNER" },
      { type: "SET_USER_ROLE", userId: "u-owner", role: "ADMIN" },
    ]) {
      const denied = await postAction(request, payload);
      expect(denied.status).toBe(422);
      expect(denied.body.error?.code).toBe("FORBIDDEN");
    }
    expect(await getState(request)).toEqual(ownerState);

    expectNoPageIssues(issues);
  });

  test("категории: создание и редактирование правил, валидация и запрет создания ивентов участникам", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-admin");
    await openApp(page, "/admin?tab=categories");

    await expect(page.locator("main h2")).toHaveText("Категории ивентов");
    await expect(page.locator("main ul.grid > li.card")).toHaveCount(5);
    const tournaments = categoryCard(page, "Турниры");
    await expect(tournaments).toContainText("Создание и публикация сразу");
    await expect(tournaments).toContainText("Без модерации");
    await expect(tournaments).toContainText("4 ивентов");

    // Новая категория: валидация названия и дубликата.
    await page.getByRole("button", { name: "Новая категория" }).click();
    let modal = page.getByRole("dialog", { name: /^Новая категория$/ });
    await expect(modal).toBeVisible();
    const createSwitch = modal.getByRole("switch", { name: "Участники могут создавать ивенты" });
    const moderationSwitch = modal.getByRole("switch", { name: "Требуется модерация" });
    const publishSwitch = modal.getByRole("switch", {
      name: "Участники публикуют сразу, без модерации",
    });
    await expect(createSwitch).toHaveAttribute("aria-checked", "true");
    await expect(moderationSwitch).toHaveAttribute("aria-checked", "true");
    await expect(publishSwitch).toBeDisabled();
    await expect(publishSwitch).toHaveAttribute("aria-checked", "false");

    await modal.getByRole("button", { name: "Создать категорию" }).click();
    await expect(modal.locator("#category-name-error")).toHaveText(
      "Название категории — минимум 2 символа.",
    );
    await expect(modal.locator("#category-name")).toHaveAttribute("aria-invalid", "true");
    await expect(modal.locator("#category-name")).toBeFocused();

    await modal.locator("#category-name").fill("Турниры");
    await modal.getByRole("button", { name: "Создать категорию" }).click();
    await expect(modal.locator("#category-name-error")).toHaveText(
      "Категория с таким названием уже существует.",
    );
    await expect(modal.locator("#category-name-error")).toHaveCount(1);

    // Правила для участников: без модерации → черновик или прямая публикация.
    await modal.locator("#category-name").fill("Кино-вечера");
    await modal
      .locator("#category-description")
      .fill("Совместные просмотры фильмов и обсуждения после показа.");
    await expect(modal).toContainText(
      "создаёт ивент → ивент уходит на модерацию → публикуется после одобрения.",
    );
    await moderationSwitch.click();
    await expect(moderationSwitch).toHaveAttribute("aria-checked", "false");
    await expect(publishSwitch).toBeEnabled();
    await expect(publishSwitch).toHaveAttribute("aria-checked", "false");
    await expect(modal).toContainText(
      "создаёт только черновик → публикует владелец или администратор.",
    );
    await publishSwitch.click();
    await expect(publishSwitch).toHaveAttribute("aria-checked", "true");
    await expect(modal).toContainText("создаёт ивент → публикуется сразу.");

    const beforeCreate = await getState(request);
    await modal.getByRole("button", { name: "Создать категорию" }).click();
    await expect(toast(page, "Категория создана")).toBeVisible();
    await expect(modal).toBeHidden();
    await expect(page.locator("main ul.grid > li.card")).toHaveCount(6);

    let state = await getState(request);
    const created = state.categories.find(
      (category) => !beforeCreate.categories.some((previous) => previous.id === category.id),
    );
    expect(created).toMatchObject({
      name: "Кино-вечера",
      description: "Совместные просмотры фильмов и обсуждения после показа.",
      createRoles: ["OWNER", "ADMIN", "MEMBER"],
      publishRoles: ["OWNER", "ADMIN", "MEMBER"],
      moderationRequired: false,
    });
    expect(
      state.auditLog.some(
        (entry) =>
          entry.action === "CATEGORY_CREATED" &&
          entry.actorId === "u-admin" &&
          entry.entityLabel === "Кино-вечера",
      ),
    ).toBe(true);

    let newCard = categoryCard(page, "Кино-вечера");
    await expect(newCard).toContainText("0 ивентов");
    await expect(newCard).toContainText("Создание и публикация сразу");
    await expect(newCard).toContainText("Без модерации");
    await expect(newCard).toContainText("Создают: все роли · Публикуют: все роли");

    // Редактирование: включаем модерацию — прямая публикация становится недоступна.
    await newCard.getByRole("button", { name: "Изменить" }).click();
    modal = page.getByRole("dialog", { name: /^Изменить категорию$/ });
    await expect(modal.locator("#category-name")).toHaveValue("Кино-вечера");
    const editModeration = modal.getByRole("switch", { name: "Требуется модерация" });
    const editPublish = modal.getByRole("switch", {
      name: "Участники публикуют сразу, без модерации",
    });
    await expect(editModeration).toHaveAttribute("aria-checked", "false");
    await expect(editPublish).toHaveAttribute("aria-checked", "true");
    await editModeration.click();
    await expect(editPublish).toBeDisabled();
    await expect(editPublish).toHaveAttribute("aria-checked", "false");
    await expect(modal).toContainText(
      "создаёт ивент → ивент уходит на модерацию → публикуется после одобрения («Отправить на модерацию»).",
    );
    await modal.getByRole("button", { name: "Сохранить категорию" }).click();
    await expect(toast(page, "Категория обновлена")).toBeVisible();
    await expect(modal).toBeHidden();

    state = await getState(request);
    const updated = state.categories.find((category) => category.id === created!.id)!;
    expect(updated.moderationRequired).toBe(true);
    expect(updated.createRoles).toEqual(["OWNER", "ADMIN", "MEMBER"]);
    expect(updated.publishRoles).toEqual(["OWNER", "ADMIN"]);
    const updateAudit = state.auditLog.find(
      (entry) => entry.action === "CATEGORY_UPDATED" && entry.entityId === created!.id,
    );
    expect(updateAudit).toMatchObject({ actorId: "u-admin", entityLabel: "Кино-вечера" });
    expect(updateAudit?.changes).toEqual(
      expect.arrayContaining([
        { field: "Модерация", from: "Не требуется", to: "Требуется" },
        { field: "Прямая публикация участниками", from: "Разрешена", to: "Запрещена" },
      ]),
    );
    newCard = categoryCard(page, "Кино-вечера");
    await expect(newCard).toContainText("Создание → на модерацию");
    await expect(newCard).toContainText("Модерация включена");
    await expect(newCard).toContainText("Публикуют: админы после модерации");

    // «Турниры»: запрещаем участникам создавать ивенты.
    await tournaments.getByRole("button", { name: "Изменить" }).click();
    modal = page.getByRole("dialog", { name: /^Изменить категорию$/ });
    const editCreate = modal.getByRole("switch", { name: "Участники могут создавать ивенты" });
    const editTournamentsModeration = modal.getByRole("switch", { name: "Требуется модерация" });
    const editTournamentsPublish = modal.getByRole("switch", {
      name: "Участники публикуют сразу, без модерации",
    });
    await expect(editCreate).toHaveAttribute("aria-checked", "true");
    await expect(editTournamentsPublish).toHaveAttribute("aria-checked", "true");
    await editCreate.click();
    await expect(editCreate).toHaveAttribute("aria-checked", "false");
    await expect(editTournamentsModeration).toBeDisabled();
    await expect(editTournamentsPublish).toBeDisabled();
    await expect(editTournamentsPublish).toHaveAttribute("aria-checked", "false");
    await expect(modal).toContainText("создание ивентов в категории недоступно.");
    await modal.getByRole("button", { name: "Сохранить категорию" }).click();
    await expect(toast(page, "Категория обновлена")).toBeVisible();
    await expect(modal).toBeHidden();

    await expect(tournaments).toContainText("Участники не могут создавать");
    await expect(tournaments).toContainText("Создают: владелец и админы · Публикуют: владелец и админы");

    state = await getState(request);
    const lockedTournaments = state.categories.find((category) => category.id === "cat-tournaments")!;
    expect(lockedTournaments.createRoles).toEqual(["OWNER", "ADMIN"]);
    expect(lockedTournaments.publishRoles).toEqual(["OWNER", "ADMIN"]);
    expect(
      state.auditLog.some(
        (entry) =>
          entry.action === "CATEGORY_UPDATED" &&
          entry.entityId === "cat-tournaments" &&
          entry.changes.some(
            (change) =>
              change.field === "Создание участниками" &&
              change.from === "Разрешено" &&
              change.to === "Запрещено",
          ),
      ),
    ).toBe(true);

    // Сервер: после запрета участник больше не может создавать ивенты в «Турнирах».
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-member" })).status).toBe(200);
    const deniedCreate = await postAction(request, {
      type: "CREATE_EVENT",
      input: VALID_EVENT_INPUT,
      publish: true,
    });
    expect(deniedCreate.status).toBe(422);
    expect(deniedCreate.body.error?.code).toBe("FORBIDDEN");

    expectNoPageIssues(issues);
  });

  test("журнал действий: поиск, фильтры по действию и результату, раскрытие изменений и пагинация", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-dasha");
    for (let index = 1; index <= 22; index += 1) {
      const response = await postAction(request, {
        type: "ADD_COMMENT",
        eventId: "ev-meetup",
        body: `Нагрузочный комментарий ${index}`,
      });
      expect(response.status).toBe(200);
    }
    expect((await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-admin" })).status).toBe(200);

    await openApp(page, "/admin?tab=audit");
    await expect(page.locator("main h2")).toHaveText("Журнал действий");
    await expect(page.getByText("Записей: 32", { exact: true })).toBeVisible();
    await expect(page.getByText("Отказано в доступе: 1", { exact: true })).toBeVisible();
    await expect(page.locator("main")).toContainText("Найдено 32 из 32 записей");

    // Первая страница: 20 записей, самая свежая — комментарий Даши.
    let entries = page.locator("li[data-audit-id]");
    await expect(entries).toHaveCount(20);
    const first = entries.first();
    await expect(first).toContainText("Комментарий добавлен");
    await expect(first).toContainText("Успешно");
    await expect(first).toContainText("Даша");
    await expect(first).toContainText("Комментарий к «Созвон-знакомство для новичков»");
    await expect(first).toContainText("Показать изменения (1)");
    await expect(page.getByText("Показано 20 из 32")).toBeVisible();

    await page.getByRole("button", { name: "Показать ещё (12)" }).click();
    await expect(entries).toHaveCount(32);
    await expect(page.getByRole("button", { name: /Показать ещё/ })).toHaveCount(0);

    // Фильтр по действию + раскрытие изменений.
    await page.getByLabel("Фильтр по действию").selectOption("COMMENT_CREATED");
    await expect(page.locator("main")).toContainText("Найдено 22 из 32 записей");
    await expect(entries).toHaveCount(20);
    await expect(page.getByRole("button", { name: "Показать ещё (2)" })).toBeVisible();
    for (let index = 0; index < 20; index += 1) {
      await expect(entries.nth(index)).toContainText("Комментарий добавлен");
    }

    const newest = entries.first();
    await newest.getByRole("button", { name: "Показать изменения (1)" }).click();
    await expect(newest.getByRole("button", { name: "Скрыть изменения (1)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const changesTable = newest.locator("table");
    await expect(changesTable.getByRole("columnheader", { name: "Поле" })).toBeVisible();
    await expect(changesTable.getByRole("columnheader", { name: "Было" })).toBeVisible();
    await expect(changesTable.getByRole("columnheader", { name: "Стало" })).toBeVisible();
    const changeRow = changesTable.locator("tbody tr");
    await expect(changeRow).toHaveCount(1);
    await expect(changeRow.locator("th")).toHaveText("Текст");
    await expect(changeRow.locator("td").nth(0)).toHaveText("—");
    await expect(changeRow.locator("td").nth(1)).toHaveText("Нагрузочный комментарий 22");
    await newest.getByRole("button", { name: "Скрыть изменения (1)" }).click();
    await expect(newest.locator("table")).toHaveCount(0);
    await expect(newest.getByRole("button", { name: "Показать изменения (1)" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await page.getByRole("button", { name: "Показать ещё (2)" }).click();
    await expect(entries).toHaveCount(22);

    // Комбинация фильтров без результатов: пустое состояние и сброс.
    await page.getByLabel("Фильтр по результату").selectOption("DENIED");
    await expect(entries).toHaveCount(0);
    await expect(page.getByText("Записей не найдено")).toBeVisible();
    await expect(page.getByRole("button", { name: "Сбросить фильтры" })).toHaveCount(2);
    await page.getByRole("button", { name: "Сбросить фильтры" }).last().click();
    await expect(page.getByLabel("Фильтр по действию")).toHaveValue("ALL");
    await expect(page.getByLabel("Фильтр по результату")).toHaveValue("ALL");
    await expect(entries).toHaveCount(20);
    await expect(page.locator("main")).toContainText("Найдено 32 из 32 записей");

    // Фильтр по результату «Отказано»: только seed-запись о входе.
    await page.getByLabel("Фильтр по результату").selectOption("DENIED");
    await expect(page.locator("main")).toContainText("Найдено 1 из 32 записей");
    await expect(entries).toHaveCount(1);
    await expect(entries.first()).toContainText("Вход отклонён");
    await expect(entries.first()).toContainText("Отказано");
    await expect(entries.first()).toContainText("Система");
    await expect(entries.first()).toContainText(
      "У пользователя нет разрешённой роли на Discord-сервере сообщества.",
    );
    await expect(entries.first().getByRole("button", { name: /изменения/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Сбросить фильтры" }).first().click();
    await expect(page.getByLabel("Фильтр по результату")).toHaveValue("ALL");

    // Поиск по журналу и очистка поиска.
    const search = page.locator("#audit-search");
    await search.fill("Даша");
    await expect(page.locator("main")).toContainText("Найдено 22 из 32 записей");
    await expect(entries).toHaveCount(20);
    for (let index = 0; index < 20; index += 1) {
      await expect(entries.nth(index)).toContainText("Даша");
    }
    await page.getByRole("button", { name: "Очистить поиск" }).click();
    await expect(search).toHaveValue("");
    await expect(page.locator("main")).toContainText("Найдено 32 из 32 записей");
    await expect(page.getByRole("button", { name: "Очистить поиск" })).toHaveCount(0);

    await search.fill("несуществующий-запрос");
    await expect(page.getByText("Записей не найдено")).toBeVisible();
    await expect(entries).toHaveCount(0);
    await page.getByRole("button", { name: "Сбросить фильтры" }).first().click();
    await expect(search).toHaveValue("");
    await expect(entries).toHaveCount(20);

    // Seed-запись о смене роли: изменения «Роль: Участник → Администратор».
    await page.getByLabel("Фильтр по действию").selectOption("USER_ROLE_CHANGED");
    await expect(entries).toHaveCount(1);
    const roleEntry = entries.first();
    await expect(roleEntry).toContainText("Роль пользователя изменена");
    await expect(roleEntry).toContainText("Артём");
    await expect(roleEntry).toContainText("Лера");
    await expect(roleEntry).toContainText("(u-admin)");
    await roleEntry.getByRole("button", { name: "Показать изменения (1)" }).click();
    const roleTable = roleEntry.locator("table");
    await expect(roleTable.locator("tbody tr")).toHaveCount(1);
    await expect(roleTable.locator("tbody th")).toHaveText("Роль");
    await expect(roleTable.locator("tbody td").nth(0)).toHaveText("Участник");
    await expect(roleTable.locator("tbody td").nth(1)).toHaveText("Администратор");

    expectNoPageIssues(issues);
  });

  test("настройки платформы: валидация, сброс, сохранение и демо-проверка Discord", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await resetDemo(request, "u-owner");
    await openApp(page, "/admin?tab=settings");

    await expect(page.locator("main h2")).toHaveText("Настройки платформы");
    await expect(adminTab(page, "settings")).toHaveAttribute("aria-selected", "true");

    const community = page.locator("#settings-community-name");
    const timezone = page.locator("#settings-timezone");
    const guild = page.locator("#settings-guild");
    const interval = page.locator("#settings-interval");
    const retries = page.locator("#settings-retries");
    const delay = page.locator("#settings-delay");
    const bgSwitch = page.getByRole("switch", { name: "Фоновая проверка членства и ролей" });
    const saveButton = page.getByRole("button", { name: "Сохранить настройки" });
    const resetButton = page.getByRole("button", { name: "Сбросить изменения" });

    await expect(community).toHaveValue("2DIV");
    await expect(timezone).toHaveValue("Europe/Moscow");
    await expect(guild).toHaveValue("102938475610293847");
    await expect(page.locator("#settings-role-id-0")).toHaveValue("102938475610293850");
    await expect(page.locator("#settings-role-label-0")).toHaveValue("Участник сервера");
    await expect(page.locator("#settings-role-id-1")).toHaveValue("102938475610293851");
    await expect(page.locator("#settings-role-label-1")).toHaveValue("Проверенный участник");
    await expect(bgSwitch).toHaveAttribute("aria-checked", "true");
    await expect(interval).toHaveValue("30");
    await expect(retries).toHaveValue("3");
    await expect(delay).toHaveValue("2000");
    await expect(page.getByText("Все изменения сохранены в демо-состоянии.")).toBeVisible();
    await expect(saveButton).toBeDisabled();
    await expect(resetButton).toBeDisabled();

    // Несохранённые изменения и сброс черновика.
    await community.fill("2DIV Community");
    await expect(page.getByText("Есть несохранённые изменения.")).toBeVisible();
    await expect(saveButton).toBeEnabled();
    await expect(resetButton).toBeEnabled();
    await resetButton.click();
    await expect(community).toHaveValue("2DIV");
    await expect(page.getByText("Все изменения сохранены в демо-состоянии.")).toBeVisible();
    await expect(saveButton).toBeDisabled();

    // Серверная валидация настроек.
    const badName = await postAction(request, {
      type: "UPDATE_SETTINGS",
      patch: { communityName: "A" },
    });
    expect(badName.status).toBe(422);
    expect(badName.body.error?.code).toBe("VALIDATION_ERROR");

    // Валидация формы: 6 ошибок, фокус на первом невалидном поле, состояние не меняется.
    const beforeInvalid = await getState(request);
    await community.fill("");
    await guild.fill("12345");
    await interval.fill("0");
    await retries.fill("11");
    await delay.fill("50");
    await page.getByRole("button", { name: "Добавить роль" }).click();
    await page.locator("#settings-role-id-2").fill("abc");
    await page.locator("#settings-role-label-2").fill("Плохая роль");

    await saveButton.click();
    const summary = page
      .locator("#settings-form")
      .getByRole("alert")
      .filter({ hasText: "Проверьте форму" });
    await expect(summary).toHaveText(/Проверьте форму: 6 полей требуют внимания\./);
    await expect(page.locator("#settings-community-name-error")).toHaveText(
      "Название сообщества — минимум 2 символа.",
    );
    await expect(page.locator("#settings-guild-error")).toHaveText(
      "ID сервера Discord — 17–20 цифр.",
    );
    await expect(page.locator("#settings-roles-error")).toHaveText(
      "ID роли Discord должен состоять из 17–20 цифр.",
    );
    await expect(page.locator("#settings-interval-error")).toHaveText(
      "Интервал проверки — целое число от 1 до 1440 минут.",
    );
    await expect(page.locator("#settings-retries-error")).toHaveText(
      "Количество повторов — целое число от 0 до 10.",
    );
    await expect(page.locator("#settings-delay-error")).toHaveText(
      "Задержка между попытками — от 100 до 60 000 мс.",
    );
    await expect(community).toHaveAttribute("aria-invalid", "true");
    await expect(community).toBeFocused();
    expect(await getState(request)).toEqual(beforeInvalid);

    // Исправляем значения, удаляем плохую роль, меняем часовой пояс и выключаем фон.
    await community.fill("2DIV Community");
    await guild.fill("123456789012345678");
    await timezone.selectOption("Asia/Vladivostok");
    await interval.fill("45");
    await retries.fill("4");
    await delay.fill("3000");
    await page.getByRole("button", { name: "Удалить роль Плохая роль" }).click();
    await expect(page.locator("#settings-role-id-2")).toHaveCount(0);
    await bgSwitch.click();
    await expect(bgSwitch).toHaveAttribute("aria-checked", "false");
    await expect(interval).toBeDisabled();
    await expect(retries).toBeDisabled();
    await expect(delay).toBeDisabled();
    await expect(
      page.getByText(
        "Параметры интервала, повторов и задержки неактивны, пока фоновая проверка выключена.",
      ),
    ).toBeVisible();
    await expect(page.locator("#settings-form [role='alert']")).toHaveCount(0);

    await saveButton.click();
    await expect(toast(page, "Настройки сохранены")).toBeVisible();
    await expect(page.getByText("Все изменения сохранены в демо-состоянии.")).toBeVisible();
    await expect(saveButton).toBeDisabled();
    await expect(resetButton).toBeDisabled();

    let state = await getState(request);
    expect(state.settings).toEqual({
      communityName: "2DIV Community",
      timezone: "Asia/Vladivostok",
      discordGuildId: "123456789012345678",
      discordAllowedRoles: [
        { id: "102938475610293850", label: "Участник сервера" },
        { id: "102938475610293851", label: "Проверенный участник" },
      ],
      discordBackgroundCheckEnabled: false,
      discordCheckIntervalMinutes: 45,
      discordMaxRetries: 4,
      discordRetryDelayMs: 3000,
    });
    const settingsAudit = state.auditLog
      .filter((entry) => entry.action === "SETTINGS_UPDATED" && entry.actorId === "u-owner")
      .at(-1);
    expect(settingsAudit?.changes).toEqual(
      expect.arrayContaining([
        { field: "communityName", from: "2DIV", to: "2DIV Community" },
        { field: "timezone", from: "Europe/Moscow", to: "Asia/Vladivostok" },
        { field: "discordGuildId", from: "102938475610293847", to: "123456789012345678" },
        { field: "discordBackgroundCheckEnabled", from: "Включена", to: "Отключена" },
        { field: "discordCheckIntervalMinutes", from: "30", to: "45" },
        { field: "discordMaxRetries", from: "3", to: "4" },
        { field: "discordRetryDelayMs", from: "2000", to: "3000" },
      ]),
    );

    // После сохранения форма перемонтирована с сохранёнными значениями.
    await expect(community).toHaveValue("2DIV Community");
    await expect(guild).toHaveValue("123456789012345678");
    await expect(interval).toHaveValue("45");
    await expect(interval).toBeDisabled();
    await expect(bgSwitch).toHaveAttribute("aria-checked", "false");
    const savedSettings = state.settings;

    // Включаем фон обратно и запускаем демо-проверку: 4 успеха, 0 предупреждений, 0 ошибок.
    await bgSwitch.click();
    await expect(interval).toBeEnabled();
    await expect(retries).toBeEnabled();
    await expect(delay).toBeEnabled();
    const checkButton = page.getByRole("button", { name: "Проверить (демо)" });
    await checkButton.click();
    const report = page.getByTestId("settings-check-report");
    await expect(report).toBeVisible();
    await expect(report).toContainText(/Проверка от \d{2}:\d{2}:\d{2}/);
    await expect(report).toContainText("Успешно: 4");
    await expect(report).toContainText("Предупреждений: 0");
    await expect(report).toContainText("Ошибок: 0");
    await expect(report.locator("li")).toHaveCount(5);
    await expect(report).toContainText("Сообщество");
    await expect(report).toContainText("Название «2DIV Community» и часовой пояс Asia/Vladivostok прошли проверку.");
    await expect(report).toContainText("Формат ID 123456789012345678 корректен (17–20 цифр).");
    await expect(report).toContainText("2 роли для проверки: Участник сервера, Проверенный участник.");
    await expect(report).toContainText(
      "Включена: каждые 45 мин, повторов 4, задержка между попытками 3000 мс.",
    );
    await expect(report).toContainText("Сеть не используется");
    await expect(report).toContainText("Демо-проверка выполнена локально: запрос к Discord не отправлялся.");
    // Проверка не сохраняет настройки и не меняет состояние.
    expect(await getState(request)).toEqual(state);

    // Любая правка черновика очищает отчёт.
    await community.fill("2DIV Community 2");
    await expect(report).toHaveCount(0);
    await resetButton.click();
    await expect(community).toHaveValue("2DIV Community");

    // Некорректный черновик: ошибка ID сервера и предупреждение об отсутствии ролей.
    await page.getByRole("button", { name: "Удалить роль Участник сервера" }).click();
    await page.getByRole("button", { name: "Удалить роль Проверенный участник" }).click();
    await guild.fill("123");
    await checkButton.click();
    await expect(report).toBeVisible();
    await expect(report).toContainText("Успешно: 1");
    await expect(report).toContainText("Предупреждений: 1");
    await expect(report).toContainText("Ошибок: 1");
    await expect(report.locator("li")).toHaveCount(5);
    await expect(report).toContainText("ID сервера Discord — 17–20 цифр.");
    await expect(report).toContainText("Ошибка");
    await expect(report).toContainText(
      "Разрешённые роли не заданы — при включении фоновой проверки доступ будет только у владельца сервера.",
    );
    await expect(report).toContainText("Предупреждение");
    // Фоновая проверка выключена в сохранённых настройках — отчёт показывает справку, а не успех.
    await expect(report).toContainText(
      "Выключена: членство и роли будут проверяться только при входе через Discord.",
    );
    await expect(report).toContainText("Справка");
    await expect(page.locator("#settings-guild-error")).toHaveText("ID сервера Discord — 17–20 цифр.");
    await expect(page.locator("#settings-roles-error")).toHaveCount(0);
    // Демо-проверка по-прежнему не сохраняет черновик.
    expect(await getState(request)).toEqual(state);
    expect(savedSettings.communityName).toBe("2DIV Community");

    expectNoPageIssues(issues);
  });
});
