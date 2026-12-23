import fs from "node:fs";
import { expect, test } from "@playwright/test";
import {
  dialog,
  eventCard,
  eventToggle,
  expectNoPageIssues,
  expandEvent,
  getState,
  openApp,
  postAction,
  resetDemo,
  sidebar,
  switchPersona,
  toast,
  trackPageIssues,
} from "./helpers";

test.describe("Афиша: раскрытие карточек, регистрация, комментарии, реакции и заявки", () => {
  test.beforeEach(async ({ request }) => {
    await resetDemo(request);
  });

  test("карточка раскрывается прямо в ленте: открыт только один ивент, повторный клик и «Свернуть» закрывают", async ({
    page,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events");

    await expect(page.locator("article[data-event-id]")).toHaveCount(11);
    await expect(page.locator('article[data-expanded="true"]')).toHaveCount(0);

    // Раскрываем первый ивент — он открывается на месте, без перехода на отдельную страницу.
    await eventToggle(page, "ev-quiz").click();
    await expect(eventCard(page, "ev-quiz")).toHaveAttribute("data-expanded", "true");
    await expect(eventToggle(page, "ev-quiz")).toHaveAttribute("aria-expanded", "true");
    await expect(eventToggle(page, "ev-quiz")).toHaveAttribute("aria-controls", "event-panel-ev-quiz");
    const panel = page.locator("#event-panel-ev-quiz");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("region", { name: /Подробности ивента/ })).toHaveCount(0);
    await expect(panel.getByRole("heading", { name: "Описание" })).toBeVisible();
    await expect(panel.getByRole("region", { name: "Регистрация" })).toBeVisible();
    await expect(page).toHaveURL(/\/events\?event=ev-quiz$/);

    // Клик по другой карточке раскрывает её и сворачивает предыдущую.
    await eventToggle(page, "ev-meetup").click();
    await expect(eventCard(page, "ev-meetup")).toHaveAttribute("data-expanded", "true");
    await expect(eventCard(page, "ev-quiz")).toHaveAttribute("data-expanded", "false");
    await expect(page.locator("#event-panel-ev-quiz")).toHaveCount(0);
    await expect(page.locator('article[data-expanded="true"]')).toHaveCount(1);
    await expect(page).toHaveURL(/\/events\?event=ev-meetup$/);

    // Повторный клик по заголовку сворачивает карточку и очищает URL.
    await eventToggle(page, "ev-meetup").click();
    await expect(eventCard(page, "ev-meetup")).toHaveAttribute("data-expanded", "false");
    await expect(eventToggle(page, "ev-meetup")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator('article[data-expanded="true"]')).toHaveCount(0);
    await expect(page).not.toHaveURL(/event=/);

    // Кнопка «Свернуть» в раскрытой карточке работает так же.
    await expandEvent(page, "ev-quiz");
    await page.locator("#event-panel-ev-quiz").getByRole("button", { name: "Свернуть" }).click();
    await expect(eventCard(page, "ev-quiz")).toHaveAttribute("data-expanded", "false");
    await expect(page).not.toHaveURL(/event=/);

    // Прямая ссылка ?event=… сразу раскрывает нужный ивент.
    await openApp(page, "/events?event=ev-coop");
    await expect(eventCard(page, "ev-coop")).toHaveAttribute("data-expanded", "true");
    await expect(page.locator("#event-panel-ev-coop")).toBeVisible();
    await eventToggle(page, "ev-coop").click();
    await expect(eventCard(page, "ev-coop")).toHaveAttribute("data-expanded", "false");

    expectNoPageIssues(issues);
  });

  test("режим сетки растягивает раскрытую карточку на всю строку, фильтры, область и сортировка работают", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events");

    const gridButton = page.getByRole("button", { name: "Сетка" });
    const feedButton = page.getByRole("button", { name: "Лента" });
    await expect(feedButton).toHaveAttribute("aria-pressed", "true");

    await gridButton.click();
    await expect(gridButton).toHaveAttribute("aria-pressed", "true");
    await expect(feedButton).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Сетка: раскрытая карточка занимает всю строку")).toBeVisible();

    await eventToggle(page, "ev-quiz").click();
    const expandedCard = eventCard(page, "ev-quiz");
    await expect(expandedCard).toHaveAttribute("data-expanded", "true");
    await expect(expandedCard).toHaveClass(/col-span-full/);
    await expect(page.locator('article[data-expanded="true"]')).toHaveCount(1);

    await eventToggle(page, "ev-quiz").click();
    await expect(eventCard(page, "ev-quiz")).toHaveClass(/^(?!.*col-span-full).*$/);

    await feedButton.click();
    await expect(feedButton).toHaveAttribute("aria-pressed", "true");

    // Статус: завершённые ивенты.
    await page.getByLabel("Фильтр по статусу").selectOption("COMPLETED");
    await expect(page.getByText("Показано 2 из 11 ивентов")).toBeVisible();
    const completedIds = await page
      .locator("article[data-event-id]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-event-id")));
    expect(completedIds.sort()).toEqual(["ev-artbattle", "ev-dota"]);

    await page.getByRole("button", { name: "Сбросить фильтры" }).click();
    await expect(page.locator("article[data-event-id]")).toHaveCount(11);

    // Поиск по названию/описанию.
    const searchInput = page.getByPlaceholder("Поиск по названию или описанию…");
    await searchInput.fill("квиз");
    await expect(page.getByText("Показано 1 из 11 ивентов")).toBeVisible();
    await expect(page.locator("article[data-event-id]")).toHaveCount(1);
    await expect(eventCard(page, "ev-quiz")).toBeVisible();

    await page.getByRole("button", { name: "Очистить поиск" }).click();
    await expect(page.locator("article[data-event-id]")).toHaveCount(11);

    // Область «Черновики»: участник видит только свои черновики.
    await page.getByLabel("Фильтр по времени").selectOption("DRAFTS");
    await expect(page.getByText("Показано 2 из 11 ивентов")).toBeVisible();
    const draftIds = await page
      .locator("article[data-event-id]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-event-id")));
    expect(draftIds.sort()).toEqual(["ev-chess", "ev-competition"]);

    // Комбинация фильтров без результатов показывает пустое состояние.
    await page.getByLabel("Фильтр по статусу").selectOption("PUBLISHED");
    await expect(page.getByText("Ничего не найдено")).toBeVisible();
    await page.getByRole("button", { name: "Сбросить фильтры" }).last().click();
    await expect(page.locator("article[data-event-id]")).toHaveCount(11);

    // Сортировка по названию совпадает с алфавитным порядком видимых ивентов.
    const state = await getState(request);
    await page.getByLabel("Сортировка ивентов").selectOption("TITLE");
    const sortedIds = await page
      .locator("article[data-event-id]")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-event-id")));
    const expectedIds = state.events
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title, "ru"))
      .map((event) => event.id);
    expect(sortedIds).toEqual(expectedIds);

    expectNoPageIssues(issues);
  });

  test("регистрация на квиз: валидация обязательных полей, успешная заявка и защита от повторов и переполнения", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events?event=ev-quiz");

    const panel = page.locator("#event-panel-ev-quiz");
    await panel.getByRole("button", { name: "Зарегистрироваться" }).click();

    const modal = dialog(page, "Регистрация на ивент");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Новогодний квиз сообщества");
    await expect(modal).toContainText("Зарегистрировано: 3 · без лимита");

    // Отправка пустой формы подсвечивает обязательное поле «Сколько вас будет?».
    await modal.getByRole("button", { name: "Подтвердить регистрацию" }).click();
    await expect(modal.locator("#reg-f-people-error")).toBeVisible();
    await expect(modal.locator("#reg-f-people")).toHaveAttribute("aria-invalid", "true");
    await expect(modal.locator("#reg-f-people")).toBeFocused();
    await expect(modal.locator("#reg-f-topic-error")).toHaveCount(0);

    await modal.locator("#reg-f-teamname").fill("Полуночные кодеры");
    await modal.locator("#reg-f-people").fill("3");
    await modal.locator("#reg-f-topic").selectOption("Музыка");
    await modal.getByRole("button", { name: "Подтвердить регистрацию" }).click();

    await expect(modal).toBeHidden();
    await expect(toast(page, "Вы зарегистрированы")).toBeVisible();

    await expect(panel.getByText("Вы записаны", { exact: true })).toBeVisible();
    const registeredButton = panel.getByRole("button", { name: "Вы уже зарегистрированы" });
    await expect(registeredButton).toBeDisabled();
    await expect(
      panel.getByRole("region", { name: "Регистрация" }).getByText("4", { exact: true }),
    ).toBeVisible();
    await expect(panel.getByText("Полуночные кодеры")).toBeVisible();
    await expect(panel.getByText("Музыка")).toBeVisible();

    const state = await getState(request);
    const registration = state.registrations.find(
      (item) => item.eventId === "ev-quiz" && item.userId === "u-member",
    );
    expect(registration).toBeTruthy();
    expect(registration?.answers).toEqual({
      "f-teamname": "Полуночные кодеры",
      "f-people": 3,
      "f-topic": "Музыка",
    });

    // Повторная регистрация отклоняется и на стороне сервера.
    const duplicate = await postAction(request, {
      type: "REGISTER_FOR_EVENT",
      eventId: "ev-quiz",
      answers: { "f-teamname": "Ещё раз", "f-people": 2, "f-topic": "Музыка" },
    });
    expect(duplicate.status).toBe(422);
    expect(duplicate.body.ok).toBe(false);
    expect(duplicate.body.error?.code).toBe("ALREADY_REGISTERED");

    // Заполненный кооп-вечер: организатор уже записан, администратор видит «Мест не осталось».
    await openApp(page, "/events?event=ev-coop");
    const coopPanel = page.locator("#event-panel-ev-coop");
    await expect(coopPanel.getByText("Вы записаны", { exact: true })).toBeVisible();
    await expect(coopPanel.getByRole("button", { name: "Вы уже зарегистрированы" })).toBeDisabled();

    await switchPersona(page, "u-admin", "Лера");
    await openApp(page, "/events?event=ev-coop");
    const coopPanelAdmin = page.locator("#event-panel-ev-coop");
    await expect(coopPanelAdmin.getByText("Свободных мест не осталось")).toBeVisible();
    const fullButton = coopPanelAdmin.getByRole("button", { name: "Мест не осталось" });
    await expect(fullButton).toBeDisabled();
    await fullButton.click({ force: true });
    await expect(page.getByRole("dialog", { name: "Регистрация на ивент" })).toHaveCount(0);

    const full = await postAction(request, {
      type: "REGISTER_FOR_EVENT",
      eventId: "ev-coop",
      answers: { "f-nick": "Лера", "f-mic": true, "f-exp": "Новичок", "f-notes": "" },
    });
    expect(full.status).toBe(422);
    expect(full.body.error?.code).toBe("REGISTRATION_FULL");

    // Ивент без регистрации работает как свободный вход.
    await openApp(page, "/events?event=ev-cs2");
    const cs2Panel = page.locator("#event-panel-ev-cs2");
    await expect(cs2Panel.getByText("Регистрация не проводится — свободный вход.")).toBeVisible();
    await expect(cs2Panel.getByRole("button", { name: "Зарегистрироваться" })).toHaveCount(0);

    expectNoPageIssues(issues);
  });

  test("комментарии: добавление, редактирование и удаление автором, удаление модератором и режим архива", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events?event=ev-quiz");
    const panel = page.locator("#event-panel-ev-quiz");
    await panel.getByRole("button", { name: "Все комментарии" }).click();

    const drawer = dialog(page, "Комментарии");
    await expect(drawer).toBeVisible();
    await expect(drawer.locator("article")).toHaveCount(2);

    const composer = drawer.locator("#comment-composer");
    const sendButton = drawer.getByRole("button", { name: "Отправить" });
    await expect(sendButton).toBeDisabled();
    await composer.fill("Когда будет второй раунд?");
    await sendButton.click();

    await expect(drawer.locator("article")).toHaveCount(3);
    const ownArticle = drawer.locator("article").filter({ hasText: "Когда будет второй раунд?" });
    await expect(ownArticle).toBeVisible();
    await expect(ownArticle.getByText("Никита", { exact: true })).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Изменить" })).toHaveCount(1);
    await expect(composer).toHaveValue("");

    let state = await getState(request);
    const created = state.comments.find(
      (comment) => comment.eventId === "ev-quiz" && comment.authorId === "u-member",
    );
    expect(created?.body).toBe("Когда будет второй раунд?");
    expect(created?.id).toBeTruthy();

    // Редактирование своего комментария.
    await ownArticle.getByRole("button", { name: "Изменить" }).click();
    const editArea = drawer.locator(`#edit-comment-${created!.id}`);
    await expect(editArea).toHaveValue("Когда будет второй раунд?");
    await editArea.fill("Когда будет второй раунд? Жду!");
    await drawer.getByRole("button", { name: "Сохранить" }).click();

    await expect(toast(page, "Комментарий обновлён")).toBeVisible();
    await expect(drawer.getByText("Когда будет второй раунд? Жду!")).toBeVisible();
    await expect(ownArticle.getByText("· изменён")).toBeVisible();
    state = await getState(request);
    const edited = state.comments.find((comment) => comment.id === created!.id);
    expect(edited?.body).toBe("Когда будет второй раунд? Жду!");
    expect(edited?.editedAt).toBeTruthy();

    // Удаление своего комментария через подтверждение.
    await ownArticle.getByRole("button", { name: "Удалить" }).click();
    const confirm = dialog(page, "Удалить комментарий?");
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Удалить" }).click();
    await expect(confirm).toBeHidden();
    await expect(toast(page, "Комментарий удалён")).toBeVisible();
    await expect(drawer.locator("article")).toHaveCount(2);
    await expect(drawer.getByText("Когда будет второй раунд? Жду!")).toHaveCount(0);
    state = await getState(request);
    expect(state.comments.some((comment) => comment.id === created!.id)).toBe(false);

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    // Администратор удаляет чужой комментарий — автор получает уведомление.
    await switchPersona(page, "u-admin", "Лера");
    await openApp(page, "/events?event=ev-quiz");
    await page.locator("#event-panel-ev-quiz").getByRole("button", { name: "Все комментарии" }).click();
    const adminDrawer = dialog(page, "Комментарии");
    await expect(adminDrawer.locator("article")).toHaveCount(2);
    await expect(adminDrawer.getByRole("button", { name: "Изменить" })).toHaveCount(0);
    const sonyaArticle = adminDrawer.locator("article").filter({ hasText: "Снежные люди" });
    await expect(sonyaArticle).toContainText("Соня");
    await sonyaArticle.getByRole("button", { name: "Удалить" }).click();
    const adminConfirm = dialog(page, "Удалить комментарий?");
    await expect(adminConfirm).toContainText("Действие попадёт в журнал аудита.");
    await adminConfirm.getByRole("button", { name: "Удалить" }).click();
    await expect(adminConfirm).toBeHidden();
    await expect(adminDrawer.locator("article")).toHaveCount(1);
    const moderationToast = toast(page, "Комментарий удалён");
    await expect(moderationToast).toContainText("удалён модератором");

    state = await getState(request);
    expect(state.comments.some((comment) => comment.id === "c-6")).toBe(false);
    expect(
      state.notifications.some(
        (notification) =>
          notification.userId === "u-sonya" &&
          notification.title === "Комментарий удалён" &&
          notification.eventId === "ev-quiz",
      ),
    ).toBe(true);
    expect(
      state.auditLog.some(
        (entry) =>
          entry.action === "COMMENT_DELETED" &&
          entry.entityId === "c-6" &&
          entry.actorId === "u-admin",
      ),
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(adminDrawer).toBeHidden();

    // Архив: комментарии доступны только для чтения.
    await openApp(page, "/events?event=ev-anniversary");
    await page.locator("#event-panel-ev-anniversary").getByRole("button", { name: "Все комментарии" }).click();
    const archivedDrawer = dialog(page, "Комментарии");
    await expect(archivedDrawer.locator("article")).toHaveCount(2);
    await expect(
      archivedDrawer.getByText("Ивент в архиве — комментарии доступны только для чтения."),
    ).toBeVisible();
    await expect(archivedDrawer.locator("#comment-composer")).toHaveCount(0);
    await expect(archivedDrawer.getByRole("button", { name: "Удалить" })).toHaveCount(0);
    await expect(archivedDrawer.getByRole("button", { name: "Изменить" })).toHaveCount(0);

    expectNoPageIssues(issues);
  });

  test("реакции: постановка, смена, снятие, сохранение после перезагрузки и блокировка в архиве", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events?event=ev-quiz");

    const group = page.locator('#event-panel-ev-quiz [role="group"][aria-label="Реакции на ивент"]');
    await expect(group).toBeVisible();
    const fire = group.getByRole("button", { name: /Огонь/ });
    const heart = group.getByRole("button", { name: /Сердце/ });
    const like = group.getByRole("button", { name: /Нравится/ });

    await expect(fire).toHaveAttribute("aria-pressed", "false");
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await expect(fire).toContainText("1");
    await expect(heart).toContainText("1");

    // Ставим реакцию «Огонь».
    await fire.click();
    await expect(fire).toHaveAttribute("aria-pressed", "true");
    await expect(fire).toContainText("2");
    await expect(fire).toContainText("выбрано вами");

    // Меняем на «Сердце» — предыдущая реакция снимается.
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await expect(heart).toContainText("2");
    await expect(fire).toHaveAttribute("aria-pressed", "false");
    await expect(fire).toContainText("1");

    let state = await getState(request);
    let mine = state.reactions.filter(
      (reaction) => reaction.eventId === "ev-quiz" && reaction.userId === "u-member",
    );
    expect(mine.map((reaction) => reaction.type)).toEqual(["heart"]);

    // Повторный клик по выбранной реакции убирает её.
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await expect(heart).toContainText("1");
    state = await getState(request);
    mine = state.reactions.filter(
      (reaction) => reaction.eventId === "ev-quiz" && reaction.userId === "u-member",
    );
    expect(mine).toHaveLength(0);

    // Новая реакция сохраняется на сервере и переживает перезагрузку.
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(like).toContainText("2");
    await page.reload();
    await expect(page.locator("#event-panel-ev-quiz")).toBeVisible();
    const likeAfterReload = page
      .locator('#event-panel-ev-quiz [role="group"][aria-label="Реакции на ивент"]')
      .getByRole("button", { name: /Нравится/ });
    await expect(likeAfterReload).toHaveAttribute("aria-pressed", "true");
    await expect(likeAfterReload).toContainText("2");
    await likeAfterReload.click();
    await expect(likeAfterReload).toHaveAttribute("aria-pressed", "false");
    await expect(likeAfterReload).toContainText("1");

    // В архиве реакции заблокированы и в интерфейсе, и на сервере.
    await openApp(page, "/events?event=ev-anniversary");
    const archivedGroup = page.locator(
      '#event-panel-ev-anniversary [role="group"][aria-label="Реакции на ивент"]',
    );
    const archivedButtons = archivedGroup.getByRole("button");
    await expect(archivedButtons).toHaveCount(5);
    for (const button of await archivedButtons.all()) {
      await expect(button).toBeDisabled();
    }
    await expect(archivedGroup.getByRole("button", { name: /Сердце/ })).toHaveAttribute(
      "title",
      "Ивент в архиве — реакции недоступны",
    );

    const denied = await postAction(request, {
      type: "SET_REACTION",
      eventId: "ev-anniversary",
      reaction: "like",
    });
    expect(denied.status).toBe(422);
    expect(denied.body.error?.code).toBe("FORBIDDEN");

    expectNoPageIssues(issues);
  });

  test("заявки организатора: отдельная таблица, редактирование ответов и экспорт CSV", async ({
    page,
    request,
  }) => {
    const issues = trackPageIssues(page);
    await openApp(page, "/events?event=ev-coop");

    const panel = page.locator("#event-panel-ev-coop");
    await panel.getByRole("button", { name: "Заявки · 6" }).click();

    const drawer = dialog(page, "Заявки на ивент");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText("Зарегистрировано 6 из 6");
    const headers = await drawer.locator("thead th").allTextContents();
    expect(headers.map((text) => text.trim())).toEqual([
      "Участник",
      "Дата заявки",
      "Как к вам обращаться?",
      "Есть рабочий микрофон?",
      "Опыт в Lethal Company",
      "Что стоит взять с собой?",
      "Действия",
    ]);
    await expect(drawer.locator("tbody tr")).toHaveCount(6);
    const firstRow = drawer.locator("tbody tr").first();
    await expect(firstRow).toContainText("Никита");
    await expect(firstRow).toContainText("Уже выживал");

    // Редактируем заявку другого участника: предзаполненные поля и сохранение.
    await drawer.getByRole("button", { name: "Изменить заявку: Даша" }).click();
    const editModal = dialog(page, "Заявка · Даша");
    await expect(editModal).toBeVisible();
    await expect(editModal.locator("#app-r-coop-2-f-nick")).toHaveValue("Даша");
    await expect(editModal.locator("#app-r-coop-2-f-nick")).toHaveAttribute("readonly", "");
    await expect(editModal.getByRole("radio", { name: "Новичок" })).toBeChecked();
    await expect(editModal.locator("#app-r-coop-2-f-notes")).toHaveValue(
      "Только не бросайте меня одну на первой луне.",
    );

    await editModal.getByRole("radio", { name: "Уже выживал" }).check();
    await editModal
      .locator("#app-r-coop-2-f-notes")
      .fill("Только не бросайте на первой луне — беру фонарик.");
    await editModal.getByRole("button", { name: "Сохранить изменения" }).click();

    await expect(editModal).toBeHidden();
    await expect(toast(page, "Заявка обновлена")).toBeVisible();
    const dashaRow = drawer.locator("tbody tr").filter({ hasText: "Даша" });
    await expect(dashaRow).toContainText("Уже выживал");
    await expect(dashaRow).toContainText("Только не бросайте на первой луне — беру фонарик.");

    let state = await getState(request);
    const updated = state.registrations.find((item) => item.id === "r-coop-2");
    expect(updated?.answers["f-exp"]).toBe("Уже выживал");
    expect(updated?.answers["f-notes"]).toBe("Только не бросайте на первой луне — беру фонарик.");
    expect(
      state.notifications.some(
        (notification) =>
          notification.userId === "u-dasha" &&
          notification.title === "Заявка обновлена" &&
          notification.eventId === "ev-coop",
      ),
    ).toBe(true);
    const auditEntry = state.auditLog.find(
      (entry) => entry.action === "REGISTRATION_UPDATED" && entry.entityId === "r-coop-2",
    );
    expect(auditEntry?.actorId).toBe("u-member");
    expect(auditEntry?.changes.some((change) => change.field === "Опыт в Lethal Company")).toBe(true);

    // Экспорт CSV: BOM, заголовки, обновлённые данные и шесть строк заявок.
    const downloadPromise = page.waitForEvent("download");
    await drawer.getByRole("button", { name: "Экспорт CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      "zayavki-koop-vecher-prohozhdenie-lethal-company.csv",
    );
    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const raw = fs.readFileSync(filePath!, "utf8");
    expect(raw.charCodeAt(0)).toBe(0xfeff);
    const lines = raw.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(lines).toHaveLength(7);
    expect(lines[0]).toBe(
      "Участник,Discord,Дата регистрации,Как к вам обращаться?,Есть рабочий микрофон?,Опыт в Lethal Company,Что стоит взять с собой?",
    );
    expect(raw).toContain("Никита,@nikita");
    expect(raw).toContain("Даша,@dasha");
    expect(raw).toContain("Уже выживал");
    expect(raw).toContain("Только не бросайте на первой луне — беру фонарик.");
    await expect(toast(page, "CSV-файл сформирован")).toBeVisible();

    // Посторонний участник не видит кнопку «Заявки» и не может редактировать чужой ивент.
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    const switched = await postAction(request, { type: "SET_ACTIVE_USER", userId: "u-dasha" });
    expect(switched.status).toBe(200);
    await openApp(page, "/events?event=ev-coop");
    const dashaPanel = page.locator("#event-panel-ev-coop");
    await expect(dashaPanel.getByRole("button", { name: /^Заявки/ })).toHaveCount(0);
    await expect(dashaPanel.getByRole("link", { name: "Редактировать" })).toHaveCount(0);

    expectNoPageIssues(issues);
  });
});
