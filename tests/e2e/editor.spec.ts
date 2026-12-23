import { expect, test } from "@playwright/test";
import {
  eventCard,
  expectNoPageIssues,
  getState,
  openApp,
  postAction,
  resetDemo,
  switchPersona,
  toast,
  trackPageIssues,
} from "./helpers";

const LONG_DESCRIPTION =
  "Собираем команды на весенний турнир: групповой этап, плей-офф и матч за третье место.\n\nПроверьте связь и приходите в голосовой канал за 15 минут до старта.";

test.describe("Редактор ивентов: создание, конструктор полей, модерация и права", () => {
  test.beforeEach(async ({ request }) => {
    await resetDemo(request);
  });

  test("участник создаёт ивент в «Турнирах»: валидация, конструктор полей и прямая публикация", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events/new");
    await expect(page.locator("main h1")).toHaveText("Новый ивент");

    // Категория по умолчанию — «Турниры»: участник публикует ивент сразу.
    await expect(page.locator("#event-category")).toHaveValue("cat-tournaments");
    await expect(page.locator("#event-editor-form")).toContainText(
      "ивенты участников публикуются сразу, без модерации",
    );
    await expect(page.getByRole("button", { name: "Опубликовать ивент" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить черновик" })).toBeVisible();

    // Пустая форма показывает сводку ошибок и фокусирует первое проблемное поле.
    await page.getByRole("button", { name: "Опубликовать ивент" }).click();
    await expect(page.locator("#event-form-error-summary")).toContainText(
      "Проверьте форму: 2 поля требуют внимания.",
    );
    await expect(page.locator("#event-title")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#event-title")).toBeFocused();
    await expect(page.locator("#event-description")).toHaveAttribute("aria-invalid", "true");

    await page.locator("#event-title").fill("Весенний турнир по Valorant");
    await page.locator("#event-description").fill(LONG_DESCRIPTION);
    await expect(page.locator("#event-form-error-summary")).toHaveCount(0);

    // Обложка выбирается из локальных демо-иллюстраций.
    await page.getByText("Зимний кубок", { exact: true }).click();
    await expect(page.locator('input[name="event-cover"][value="winter-cup"]')).toBeChecked();

    // Первое поле формы регистрации: выпадающий список с вариантами.
    await page.getByRole("button", { name: "Добавить поле" }).click();
    const firstBlock = page.locator('[data-field-index="0"]');
    await expect(firstBlock).toBeVisible();
    await page.locator("#field-0-label").fill("Основная роль");
    await page.locator("#field-0-type").selectOption("SELECT");
    await expect(page.locator("#field-0-options-0")).toHaveValue("Вариант 1");
    await expect(page.locator("#field-0-options-1")).toHaveValue("Вариант 2");

    // Дубликаты вариантов не проходят валидацию.
    await page.locator("#field-0-options-0").fill("Дуэлянт");
    await page.locator("#field-0-options-1").fill("Дуэлянт");
    await page.getByRole("button", { name: "Опубликовать ивент" }).click();
    await expect(page.locator("#event-form-error-summary")).toContainText(
      "Проверьте форму: 1 поле требует внимания.",
    );
    await expect(page.locator("#field-0-options-error")).toHaveText(
      "Для поля выбора нужно минимум два варианта ответа.",
    );
    await page.locator("#field-0-options-1").fill("Страж");
    await expect(page.locator("#field-0-options-error")).toHaveCount(0);

    // Второе поле: короткий текст, обязательное.
    await page.getByRole("button", { name: "Добавить поле" }).click();
    const secondBlock = page.locator('[data-field-index="1"]');
    await secondBlock.locator("#field-1-label").fill("Riot ID");
    await secondBlock.getByLabel("Обязательное поле").check();
    await expect(secondBlock.getByLabel("Обязательное поле")).toBeChecked();

    // Меняем порядок полей: Riot ID поднимается выше «Основной роли».
    await page.getByRole("button", { name: "Переместить поле «Riot ID» выше" }).click();
    await expect(page.locator("#field-0-label")).toHaveValue("Riot ID");
    await expect(page.locator("#field-0-type")).toHaveValue("SHORT_TEXT");
    await expect(page.locator("#field-1-label")).toHaveValue("Основная роль");
    await expect(page.locator("#field-1-type")).toHaveValue("SELECT");
    await expect(page.locator("#field-1-options-0")).toHaveValue("Дуэлянт");
    await expect(page.locator("#field-1-options-1")).toHaveValue("Страж");

    // Добавляем и удаляем третье поле — счётчик возвращается к 2 / 20.
    await page.getByRole("button", { name: "Добавить поле" }).click();
    await expect(page.locator('[data-field-index="2"]')).toBeVisible();
    await page.locator("#field-2-label").fill("Временное поле");
    await expect(page.getByText("3 / 20", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Удалить поле «Временное поле»" }).click();
    await expect(page.locator('[data-field-index="2"]')).toHaveCount(0);
    await expect(page.getByText("2 / 20", { exact: true })).toBeVisible();

    // Лимит, дата и время.
    await page.locator("#event-limit").fill("16");
    await page.locator("#event-date").fill("2027-06-15");
    await expect(page.locator("#event-time")).toBeEnabled();
    await page.locator("#event-time").fill("19:00");

    await page.getByRole("button", { name: "Опубликовать ивент" }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-[a-z0-9-]+$/);
    const newId = new URL(page.url()).searchParams.get("event");
    expect(newId).toBeTruthy();

    await expect(toast(page, "Ивент опубликован")).toBeVisible();
    const createdCard = eventCard(page, newId!);
    await expect(createdCard).toHaveAttribute("data-expanded", "true");
    await expect(createdCard).toContainText("Весенний турнир по Valorant");
    await expect(createdCard).toContainText("Опубликован");
    await expect(createdCard).toContainText("Вы организатор");
    await expect(createdCard).toContainText("Заявки 0 / 16");

    const state = await getState(request);
    const created = state.events.find((event) => event.id === newId);
    expect(created).toBeTruthy();
    expect(created?.status).toBe("PUBLISHED");
    expect(created?.moderationState).toBe("APPROVED");
    expect(created?.authorId).toBe("u-member");
    expect(created?.categoryId).toBe("cat-tournaments");
    expect(created?.image).toBe("/demo/covers/winter-cup.svg");
    expect(created?.date).toBe("2027-06-15");
    expect(created?.time).toBe("19:00");
    expect(created?.registrationLimit).toBe(16);
    expect(created?.description).toBe(LONG_DESCRIPTION);
    expect(created?.registrationFields).toHaveLength(2);
    expect(created?.registrationFields[0]).toMatchObject({
      label: "Riot ID",
      type: "SHORT_TEXT",
      required: true,
    });
    expect(created?.registrationFields[1]).toMatchObject({
      label: "Основная роль",
      type: "SELECT",
      required: false,
      options: ["Дуэлянт", "Страж"],
    });
    const auditEntry = state.auditLog.find(
      (entry) => entry.action === "EVENT_CREATED" && entry.entityId === newId,
    );
    expect(auditEntry?.actorId).toBe("u-member");
    expect(state.auditLog.some((entry) => entry.entityId === newId && entry.action === "EVENT_PUBLISHED")).toBe(
      true,
    );

    // Новая форма регистрации работает в только что созданном ивенте.
    await page
      .locator(`#event-panel-${newId}`)
      .getByRole("button", { name: "Зарегистрироваться" })
      .click();
    const registrationDialog = page.getByRole("dialog", { name: "Регистрация на ивент" });
    await expect(registrationDialog).toBeVisible();
    await expect(registrationDialog.getByLabel("Riot ID")).toBeVisible();
    const roleSelect = registrationDialog.getByLabel("Основная роль");
    await expect(roleSelect).toBeVisible();
    expect(await roleSelect.locator("option").allTextContents()).toEqual([
      "Выберите вариант…",
      "Дуэлянт",
      "Страж",
    ]);
    await page.keyboard.press("Escape");
    await expect(registrationDialog).toBeHidden();

    expectNoPageIssues(issues);
  });

  test("ивент в «Конкурсах» уходит на модерацию; черновик можно оставить на проверке или вернуть в черновик", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events/new");

    await page.locator("#event-category").selectOption("cat-competitions");
    await expect(page.locator("#event-editor-form")).toContainText(
      "ивент попадёт на модерацию и появится в афише после одобрения администратором",
    );
    await expect(page.getByRole("button", { name: "Отправить на модерацию" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить черновик" })).toBeVisible();

    await page.locator("#event-title").fill("Конкурс зимних мемов");
    await page
      .locator("#event-description")
      .fill("Собираем смешные мемы про зимние каникулы и игры.\n\nПобедитель получит роль в Discord.");

    await page.getByRole("button", { name: "Отправить на модерацию" }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-[a-z0-9-]+$/);
    const eventId = new URL(page.url()).searchParams.get("event");
    expect(eventId).toBeTruthy();

    await expect(toast(page, "Ивент отправлен на модерацию")).toBeVisible();
    const card = eventCard(page, eventId!);
    await expect(card).toHaveAttribute("data-expanded", "true");
    await expect(card).toContainText("Конкурс зимних мемов");
    await expect(card).toContainText("Черновик");
    await expect(card).toContainText("На модерации");

    const panel = page.locator(`#event-panel-${eventId}`);
    await expect(panel).toContainText("Ивент на модерации");
    await expect(panel.getByRole("button", { name: "Одобрить" })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Отклонить" })).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: "Регистрация после модерации" }),
    ).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Редактировать" })).toBeVisible();

    let state = await getState(request);
    let created = state.events.find((event) => event.id === eventId);
    expect(created).toMatchObject({
      status: "DRAFT",
      moderationState: "PENDING",
      authorId: "u-member",
      categoryId: "cat-competitions",
    });
    expect(
      state.notifications.some(
        (notification) =>
          notification.userId === "u-owner" &&
          notification.title === "Ивент ждёт модерации" &&
          notification.eventId === eventId,
      ),
    ).toBe(true);
    expect(
      state.notifications.some(
        (notification) =>
          notification.userId === "u-admin" &&
          notification.title === "Ивент ждёт модерации" &&
          notification.eventId === eventId,
      ),
    ).toBe(true);
    expect(
      state.auditLog.some(
        (entry) => entry.action === "EVENT_SUBMITTED" && entry.entityId === eventId,
      ),
    ).toBe(true);

    // Редактирование ивента на модерации: сохраняем и оставляем на проверке.
    await openApp(page, `/events/${eventId}/edit`);
    await expect(page.locator("main h1")).toHaveText("Редактировать ивент");
    await expect(page.locator("#event-editor-form")).toContainText("Ивент на модерации");
    await expect(
      page.getByRole("button", { name: "Сохранить и оставить на модерации" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Вернуть в черновик" })).toBeVisible();

    await page.locator("#event-title").fill("Конкурс зимних мемов 2026");
    await page.getByRole("button", { name: "Сохранить и оставить на модерации" }).click();
    await expect(page).toHaveURL(new RegExp(`/events\\?event=${eventId}$`));
    const keptToast = toast(page, "Изменения сохранены");
    await expect(keptToast).toBeVisible();
    await expect(keptToast).toContainText("Ивент остался на модерации.");

    state = await getState(request);
    created = state.events.find((event) => event.id === eventId);
    expect(created?.title).toBe("Конкурс зимних мемов 2026");
    expect(created?.status).toBe("DRAFT");
    expect(created?.moderationState).toBe("PENDING");

    // Возвращаем в черновик: заявка с модерации отзывается.
    await openApp(page, `/events/${eventId}/edit`);
    await page.getByRole("button", { name: "Вернуть в черновик" }).click();
    await expect(page).toHaveURL(new RegExp(`/events\\?event=${eventId}$`));
    await expect(toast(page, "Ивент возвращён в черновик")).toBeVisible();

    state = await getState(request);
    created = state.events.find((event) => event.id === eventId);
    expect(created?.moderationState).toBe("NONE");
    expect(created?.status).toBe("DRAFT");
    // Отзыв заявки с модерации не создаёт уведомление автору, но фиксируется в журнале.
    expect(
      state.notifications.some(
        (notification) => notification.userId === "u-member" && notification.eventId === eventId,
      ),
    ).toBe(false);
    expect(
      state.auditLog.some(
        (entry) =>
          entry.entityId === eventId && entry.details === "Ивент возвращён в черновик автором.",
      ),
    ).toBe(true);

    // После возврата в черновик кнопки снова предлагают отправить на модерацию.
    await openApp(page, `/events/${eventId}/edit`);
    await expect(page.getByRole("button", { name: "Отправить на модерацию" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить черновик" })).toBeVisible();
    await page.getByRole("button", { name: "Отправить на модерацию" }).click();
    await expect(page).toHaveURL(new RegExp(`/events\\?event=${eventId}$`));
    await expect(toast(page, "Ивент отправлен на модерацию")).toBeVisible();
    state = await getState(request);
    created = state.events.find((event) => event.id === eventId);
    expect(created?.moderationState).toBe("PENDING");

    // Другой участник не видит чужой черновик ни в афише, ни по прямой ссылке.
    const switched = await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-dasha" });
    expect(switched.status).toBe(200);
    await openApp(page, "/events");
    await expect(page.locator("article[data-event-id]")).toHaveCount(9);
    await expect(eventCard(page, eventId!)).toHaveCount(0);
    await expect(eventCard(page, "ev-competition")).toHaveCount(0);
    await expect(eventCard(page, "ev-chess")).toHaveCount(0);
    await openApp(page, `/events/${eventId}/edit`);
    await expect(page.locator("main h1")).toHaveText("Ивент недоступен");

    expectNoPageIssues(issues);
  });

  test("черновик сохраняется без публикации, ev-chess публикуется автором, а права на редактирование проверяются по роли и статусу", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);

    // Публикация существующего черновика ev-chess (автор — участник, «Турниры» → прямая публикация).
    await openApp(page, "/events/ev-chess/edit");
    await expect(page.locator("main h1")).toHaveText("Редактировать ивент");
    await expect(page.locator("#event-editor-form")).toContainText("Черновик");
    await expect(page.getByRole("button", { name: "Опубликовать ивент" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить черновик" })).toBeVisible();
    await page.getByRole("button", { name: "Опубликовать ивент" }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-chess$/);
    await expect(toast(page, "Ивент опубликован")).toBeVisible();
    await expect(eventCard(page, "ev-chess")).toContainText("Опубликован");
    let state = await getState(request);
    expect(state.events.find((event) => event.id === "ev-chess")).toMatchObject({
      status: "PUBLISHED",
      moderationState: "APPROVED",
    });

    // Новый черновик: вторичная кнопка «Сохранить черновик» не отправляет ивент на модерацию.
    await openApp(page, "/events/new");
    await page.locator("#event-title").fill("Черновик кооп-вечера");
    await page
      .locator("#event-description")
      .fill("Позже добавим расписание и правила. Пока это только заготовка.");
    await page.locator("#event-category").selectOption("cat-tournaments");
    await page.getByRole("button", { name: "Сохранить черновик" }).click();
    await expect(page).toHaveURL(/\/events\?event=ev-[a-z0-9-]+$/);
    const draftId = new URL(page.url()).searchParams.get("event");
    expect(draftId).toBeTruthy();
    await expect(toast(page, "Черновик сохранён")).toBeVisible();
    const draftCard = eventCard(page, draftId!);
    await expect(draftCard).toContainText("Черновик");
    await expect(draftCard).not.toContainText("На модерации");
    await expect(draftCard).toContainText("Вы организатор");

    state = await getState(request);
    expect(state.events.find((event) => event.id === draftId)).toMatchObject({
      status: "DRAFT",
      moderationState: "NONE",
      authorId: "u-member",
    });
    expect(
      state.notifications.filter(
        (notification) =>
          notification.title === "Ивент ждёт модерации" && notification.eventId === draftId,
      ),
    ).toHaveLength(0);

    // Свой опубликованный ивент участник редактирует без повторной модерации.
    await openApp(page, "/events/ev-coop/edit");
    await expect(page.locator("main h1")).toHaveText("Редактировать ивент");
    await expect(page.getByRole("button", { name: "Сохранить изменения" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Сохранить черновик" })).toHaveCount(0);
    await expect(page.locator("#event-editor-form")).toContainText(
      "изменения сразу появятся в афише без повторной модерации",
    );

    // Чужой ивент участнику недоступен для редактирования.
    await openApp(page, "/events/ev-valorant/edit");
    await expect(page.locator("main h1")).toHaveText("Редактирование недоступно");
    await expect(page.locator("main")).toContainText("только автор или администратор сообщества");
    await expect(page.getByRole("link", { name: "К ивенту" })).toBeVisible();

    // Архивный ивент нельзя редактировать даже владельцу и администратору.
    await openApp(page, "/events/ev-anniversary/edit");
    await expect(page.locator("main h1")).toHaveText("Редактирование недоступно");
    await expect(page.locator("main")).toContainText("нельзя редактировать");

    // Администратор редактирует чужие черновики и видит чужие заявки, но не архив и не отмену.
    await switchPersona(page, "u-admin", "Лера");
    await openApp(page, "/events/ev-competition/edit");
    await expect(page.locator("main h1")).toHaveText("Редактировать ивент");
    await expect(
      page.getByRole("button", { name: "Сохранить и оставить на модерации" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Вернуть в черновик" })).toBeVisible();

    await openApp(page, "/events/ev-anniversary/edit");
    await expect(page.locator("main h1")).toHaveText("Редактирование недоступно");

    await openApp(page, "/events/ev-lan/edit");
    await expect(page.locator("main h1")).toHaveText("Редактирование недоступно");
    await expect(page.locator("main")).toContainText("Отменён");

    // Сервер тоже отклоняет правку архивного ивента и не даёт участнику чужой ивент.
    const archivePatch = await postAction(request, {
      type: "UPDATE_EVENT",
      eventId: "ev-anniversary",
      input: {
        title: "Попытка правки архива",
        description: "Описание",
        categoryId: "cat-meetings",
        image: null,
        date: null,
        time: null,
        registrationEnabled: false,
        registrationLimit: null,
        registrationFields: [],
      },
      publish: false,
    });
    expect(archivePatch.status).toBe(422);
    expect(archivePatch.body.error?.code).toBe("FORBIDDEN");

    expectNoPageIssues(issues);
  });
});
