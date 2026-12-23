import { describe, expect, it } from "vitest";
import { applyAction } from "@/demo/reducer";
import { createSeedState } from "@/demo/seed";
import type { Category, DemoAction, DemoEvent, DemoState, EventInput } from "@/demo/types";

const NOW = new Date(2026, 11, 24, 12, 0, 0);
const LATER = new Date(2026, 11, 24, 13, 30, 0);

function seed(): DemoState {
  return createSeedState(NOW);
}

function act(state: DemoState, action: DemoAction, now: Date = LATER) {
  return applyAction(state, action, now);
}

function must(state: DemoState, action: DemoAction, now: Date = LATER): DemoState {
  const result = act(state, action, now);
  if (!result.ok) throw new Error(`Действие ${action.type} не выполнено: ${result.error.code} — ${result.error.message}`);
  return result.state;
}

function expectFail(state: DemoState, action: DemoAction, code: string) {
  const result = act(state, action);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error.code).toBe(code);
  return result;
}

function as(state: DemoState, userId: string): DemoState {
  return must(state, { type: "SET_ACTIVE_USER", userId });
}

function event(state: DemoState, id: string): DemoEvent {
  const found = state.events.find((item) => item.id === id);
  if (!found) throw new Error(`Нет ивента ${id}`);
  return found;
}

function eventInput(overrides: Partial<EventInput> = {}): EventInput {
  return {
    title: "Новый ивент сообщества",
    description: "Описание нового ивента для проверки.",
    categoryId: "cat-tournaments",
    image: null,
    date: "2027-01-15",
    time: "19:00",
    registrationEnabled: true,
    registrationLimit: 8,
    registrationFields: [{ id: "f-nick", label: "Ник", type: "SHORT_TEXT", required: true }],
    ...overrides,
  };
}

describe("seed", () => {
  it("создаёт согласованный набор демо-данных", () => {
    const state = seed();
    expect(state.version).toBe(1);
    expect(state.activeUserId).toBe("u-member");
    expect(state.users).toHaveLength(8);
    expect(state.categories).toHaveLength(5);
    expect(state.events).toHaveLength(11);
    expect(state.registrations.filter((item) => item.eventId === "ev-coop")).toHaveLength(6);
    expect(event(state, "ev-coop").registrationLimit).toBe(6);
    expect(state.settings.communityName).toBe("2DIV");
    expect(state.settings.discordBackgroundCheckEnabled).toBe(true);
    expect(event(state, "ev-competition")).toMatchObject({ status: "DRAFT", moderationState: "PENDING" });
    expect(event(state, "ev-chess")).toMatchObject({ status: "DRAFT", moderationState: "NONE" });
  });

  it("даты заявок и комментариев относительны к now", () => {
    const state = createSeedState(new Date(2030, 0, 15, 12, 0, 0));
    const upcoming = state.events.find((item) => item.id === "ev-valorant");
    expect(upcoming?.date).toBe("2030-01-23");
  });
});

describe("активный пользователь и профиль", () => {
  it("SET_ACTIVE_USER переключает пользователя и отклоняет неизвестного", () => {
    const next = as(seed(), "u-owner");
    expect(next.activeUserId).toBe("u-owner");
    expectFail(seed(), { type: "SET_ACTIVE_USER", userId: "u-ghost" }, "USER_NOT_FOUND");
  });

  it("UPDATE_PROFILE обрезает пробелы, пишет аудит и не меняет состояние при повторе", () => {
    const state = seed();
    const updated = must(state, { type: "UPDATE_PROFILE", bio: "  Новая биография  " });
    expect(updated.users.find((user) => user.id === "u-member")?.bio).toBe("Новая биография");
    const audit = updated.auditLog.at(-1);
    expect(audit?.action).toBe("USER_PROFILE_UPDATED");
    expect(audit?.changes[0]).toMatchObject({ field: "bio", to: "Новая биография" });

    const same = must(updated, { type: "UPDATE_PROFILE", bio: "Новая биография" });
    expect(same.auditLog).toHaveLength(updated.auditLog.length);
  });

  it("UPDATE_PROFILE отклоняет биографию длиннее 280 символов", () => {
    expectFail(seed(), { type: "UPDATE_PROFILE", bio: "x".repeat(281) }, "VALIDATION_ERROR");
    expect(act(seed(), { type: "UPDATE_PROFILE", bio: "x".repeat(280) }).ok).toBe(true);
  });

  it("SET_NOTIFICATIONS_ENABLED меняет настройку и аудируется", () => {
    const updated = must(seed(), { type: "SET_NOTIFICATIONS_ENABLED", enabled: false });
    expect(updated.users.find((user) => user.id === "u-member")?.notificationsEnabled).toBe(false);
    expect(updated.auditLog.at(-1)?.action).toBe("USER_NOTIFICATIONS_UPDATED");
  });

  it("отключённые уведомления не создаются для пользователя", () => {
    let state = must(seed(), { type: "SET_NOTIFICATIONS_ENABLED", enabled: false });
    const beforeOwner = state.notifications.filter((item) => item.userId === "u-admin").length;
    state = must(state, {
      type: "REGISTER_FOR_EVENT",
      eventId: "ev-valorant",
      answers: { "f-riot": "Nikita#1", "f-rank": "Gold–Platinum", "f-team": "", "f-ready": true },
    });
    expect(state.notifications.filter((item) => item.userId === "u-member")).toHaveLength(
      seed().notifications.filter((item) => item.userId === "u-member").length,
    );
    expect(state.notifications.filter((item) => item.userId === "u-admin")).toHaveLength(beforeOwner + 1);
  });

  it("отметка уведомлений работает только для своих уведомлений", () => {
    const state = seed();
    const own = state.notifications.find((item) => item.userId === "u-member" && !item.readAt)!;
    const marked = must(state, { type: "MARK_NOTIFICATION_READ", notificationId: own.id });
    expect(marked.notifications.find((item) => item.id === own.id)?.readAt).toBe(LATER.toISOString());

    const foreign = state.notifications.find((item) => item.userId === "u-owner" && !item.readAt)!;
    expectFail(state, { type: "MARK_NOTIFICATION_READ", notificationId: foreign.id }, "NOTIFICATION_NOT_FOUND");

    const all = must(state, { type: "MARK_ALL_NOTIFICATIONS_READ" });
    expect(all.notifications.filter((item) => item.userId === "u-member" && !item.readAt)).toHaveLength(0);
    expect(all.notifications.filter((item) => item.userId === "u-owner" && !item.readAt).length).toBeGreaterThan(0);
  });
});

describe("создание ивента", () => {
  it("участник в турнирах публикует напрямую", () => {
    const state = seed();
    const next = must(state, { type: "CREATE_EVENT", input: eventInput(), publish: true });
    expect(next.events).toHaveLength(state.events.length + 1);
    const created = next.events.at(-1)!;
    expect(created).toMatchObject({
      status: "PUBLISHED",
      moderationState: "APPROVED",
      authorId: "u-member",
      publishedAt: LATER.toISOString(),
    });
    const actions = next.auditLog.slice(-2).map((item) => item.action);
    expect(actions).toEqual(["EVENT_CREATED", "EVENT_PUBLISHED"]);
  });

  it("участник в турнирах может сохранить черновик", () => {
    const next = must(seed(), { type: "CREATE_EVENT", input: eventInput(), publish: false });
    expect(next.events.at(-1)).toMatchObject({ status: "DRAFT", moderationState: "NONE", publishedAt: null });
  });

  it("участник в категории с модерацией отправляет ивент на проверку и уведомляет администрацию", () => {
    const state = seed();
    const next = must(state, {
      type: "CREATE_EVENT",
      input: eventInput({ categoryId: "cat-competitions" }),
      publish: true,
    });
    const created = next.events.at(-1)!;
    expect(created).toMatchObject({ status: "DRAFT", moderationState: "PENDING" });
    const newNotifications = next.notifications.slice(state.notifications.length);
    expect(newNotifications.map((item) => item.userId).sort()).toEqual(["u-admin", "u-owner"]);
    expect(next.auditLog.some((item) => item.action === "EVENT_SUBMITTED")).toBe(true);
    expect(next.auditLog.at(-1)?.action).toBe("EVENT_SUBMITTED");

    const asDraft = must(state, {
      type: "CREATE_EVENT",
      input: eventInput({ categoryId: "cat-competitions" }),
      publish: false,
    });
    expect(asDraft.events.at(-1)).toMatchObject({ status: "DRAFT", moderationState: "NONE" });
  });

  it("участник не может создавать ивенты в закрытой категории", () => {
    expectFail(seed(), { type: "CREATE_EVENT", input: eventInput({ categoryId: "cat-quiz" }), publish: false }, "FORBIDDEN");
  });

  it("публикация запрещена, если категория разрешает только черновики", () => {
    const base = seed();
    const draftOnly: Category = {
      id: "cat-draft-only",
      name: "Только черновики",
      description: "",
      createRoles: ["OWNER", "ADMIN", "MEMBER"],
      publishRoles: ["OWNER", "ADMIN"],
      moderationRequired: false,
    };
    const state: DemoState = { ...base, categories: [...base.categories, draftOnly] };
    const input = eventInput({ categoryId: "cat-draft-only" });
    expectFail(state, { type: "CREATE_EVENT", input, publish: true }, "PUBLISH_FORBIDDEN");
    const draft = must(state, { type: "CREATE_EVENT", input, publish: false });
    expect(draft.events.at(-1)).toMatchObject({ status: "DRAFT", moderationState: "NONE" });
  });

  it("владелец публикует напрямую даже в закрытой для участников категории", () => {
    const state = as(seed(), "u-owner");
    const next = must(state, {
      type: "CREATE_EVENT",
      input: eventInput({ categoryId: "cat-quiz" }),
      publish: true,
    });
    expect(next.events.at(-1)).toMatchObject({ status: "PUBLISHED", moderationState: "APPROVED" });
  });

  it("ошибка валидации возвращает VALIDATION_ERROR и не меняет исходное состояние", () => {
    const state = seed();
    const snapshot = JSON.stringify(state);
    expectFail(state, { type: "CREATE_EVENT", input: eventInput({ title: "A" }), publish: false }, "VALIDATION_ERROR");
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("редактирование ивента и семантика публикации", () => {
  it("DRAFT + PENDING: publish=true оставляет на модерации, publish=false отзывает на проверку", () => {
    const state = seed();
    const pendingUpdate = must(state, {
      type: "UPDATE_EVENT",
      eventId: "ev-competition",
      input: eventInput({ categoryId: "cat-competitions", title: "Конкурс зимних скриншотов v2" }),
      publish: true,
    });
    expect(event(pendingUpdate, "ev-competition")).toMatchObject({
      title: "Конкурс зимних скриншотов v2",
      status: "DRAFT",
      moderationState: "PENDING",
    });

    const withdrawn = must(state, {
      type: "UPDATE_EVENT",
      eventId: "ev-competition",
      input: eventInput({ categoryId: "cat-competitions" }),
      publish: false,
    });
    expect(event(withdrawn, "ev-competition")).toMatchObject({ status: "DRAFT", moderationState: "NONE" });
  });

  it("DRAFT + NONE: publish=true в турнирах публикует ивент", () => {
    const next = must(seed(), {
      type: "UPDATE_EVENT",
      eventId: "ev-chess",
      input: eventInput({ title: "Турнир по шахматам 5+0" }),
      publish: true,
    });
    expect(event(next, "ev-chess")).toMatchObject({ status: "PUBLISHED", moderationState: "APPROVED" });
    expect(next.auditLog.some((item) => item.action === "EVENT_PUBLISHED")).toBe(true);
  });

  it("отклонённый ивент: publish=false сохраняет REJECTED, publish=true отправляет заново", () => {
    const rejected = must(as(seed(), "u-admin"), {
      type: "MODERATE_EVENT",
      eventId: "ev-competition",
      decision: "reject",
      note: "Добавьте правила",
    });
    const asMember = as(rejected, "u-member");
    const updatedInput = eventInput({ categoryId: "cat-competitions", title: "Конкурс зимних скриншотов — исправлено" });
    const keptRejected = must(asMember, {
      type: "UPDATE_EVENT",
      eventId: "ev-competition",
      input: updatedInput,
      publish: false,
    });
    expect(event(keptRejected, "ev-competition")).toMatchObject({
      status: "DRAFT",
      moderationState: "REJECTED",
      moderationNote: "Добавьте правила",
    });

    const resubmitted = must(asMember, {
      type: "UPDATE_EVENT",
      eventId: "ev-competition",
      input: updatedInput,
      publish: true,
    });
    expect(event(resubmitted, "ev-competition")).toMatchObject({ status: "DRAFT", moderationState: "PENDING" });
    expect(resubmitted.auditLog.at(-1)?.action).toBe("EVENT_SUBMITTED");
  });

  it("опубликованный ивент: publish=false не меняет статус", () => {
    const next = must(seed(), {
      type: "UPDATE_EVENT",
      eventId: "ev-coop",
      input: eventInput({ categoryId: "cat-game-nights", title: "Кооп-вечер: обновлённое название" }),
      publish: false,
    });
    expect(event(next, "ev-coop")).toMatchObject({ status: "PUBLISHED", moderationState: "APPROVED" });
    expect(event(next, "ev-coop").publishedAt).toBe(event(seed(), "ev-coop").publishedAt);
  });

  it("нельзя редактировать чужой ивент или отменённый/архивный даже владельцу", () => {
    expectFail(
      as(seed(), "u-member"),
      { type: "UPDATE_EVENT", eventId: "ev-valorant", input: eventInput(), publish: false },
      "FORBIDDEN",
    );
    expectFail(
      as(seed(), "u-owner"),
      {
        type: "UPDATE_EVENT",
        eventId: "ev-lan",
        input: eventInput({ categoryId: "cat-tournaments" }),
        publish: false,
      },
      "FORBIDDEN",
    );
    expectFail(
      as(seed(), "u-admin"),
      {
        type: "UPDATE_EVENT",
        eventId: "ev-anniversary",
        input: eventInput({ categoryId: "cat-meetings" }),
        publish: false,
      },
      "FORBIDDEN",
    );
  });

  it("администратор может перенести чужой черновик в категорию, доступную для создания", () => {
    const admin = as(seed(), "u-admin");
    expectFail(
      admin,
      {
        type: "UPDATE_EVENT",
        eventId: "ev-chess",
        input: eventInput({ categoryId: "cat-missing" }),
        publish: false,
      },
      "VALIDATION_ERROR",
    );
    const published = must(admin, {
      type: "UPDATE_EVENT",
      eventId: "ev-chess",
      input: eventInput({ title: "Турнир по шахматам 5+0" }),
      publish: true,
    });
    expect(event(published, "ev-chess").status).toBe("PUBLISHED");
    // Автор — не администратор, поэтому он получает уведомление о публикации.
    const created = published.notifications.slice(seed().notifications.length);
    expect(created.some((item) => item.userId === "u-member" && item.title === "Ивент опубликован")).toBe(true);
    expect(event(published, "ev-chess").authorId).toBe("u-member");
  });
});

describe("модерация", () => {
  it("одобрение публикует ивент, уведомляет автора и пишет аудит", () => {
    const state = seed();
    const next = must(as(state, "u-admin"), {
      type: "MODERATE_EVENT",
      eventId: "ev-competition",
      decision: "approve",
    });
    expect(event(next, "ev-competition")).toMatchObject({
      status: "PUBLISHED",
      moderationState: "APPROVED",
      moderationNote: null,
      publishedAt: LATER.toISOString(),
    });
    const audit = next.auditLog.at(-1);
    expect(audit?.action).toBe("EVENT_APPROVED");
    const notification = next.notifications.at(-1);
    expect(notification).toMatchObject({ userId: "u-member", type: "moderation", eventId: "ev-competition" });
  });

  it("отклонение сохраняет комментарий и уведомляет автора; длинный комментарий отклоняется", () => {
    const admin = as(seed(), "u-admin");
    expectFail(
      admin,
      { type: "MODERATE_EVENT", eventId: "ev-competition", decision: "reject", note: "x".repeat(301) },
      "VALIDATION_ERROR",
    );

    const next = must(admin, {
      type: "MODERATE_EVENT",
      eventId: "ev-competition",
      decision: "reject",
      note: "  Добавьте правила участия.  ",
    });
    expect(event(next, "ev-competition")).toMatchObject({
      status: "DRAFT",
      moderationState: "REJECTED",
      moderationNote: "Добавьте правила участия.",
    });
    expect(next.auditLog.at(-1)?.action).toBe("EVENT_REJECTED");
    const notification = next.notifications.at(-1);
    expect(notification?.title).toBe("Ивент отклонён");
    expect(notification?.body).toContain("Добавьте правила участия.");
  });

  it("отклонение без комментария сохраняет null", () => {
    const next = must(as(seed(), "u-owner"), {
      type: "MODERATE_EVENT",
      eventId: "ev-competition",
      decision: "reject",
    });
    expect(event(next, "ev-competition").moderationNote).toBeNull();
    expect(next.notifications.at(-1)?.body).toContain("Исправьте описание");
  });

  it("участник не может модерировать, а ивент не на модерации отклоняется", () => {
    expectFail(seed(), { type: "MODERATE_EVENT", eventId: "ev-competition", decision: "approve" }, "FORBIDDEN");
    expectFail(
      as(seed(), "u-admin"),
      { type: "MODERATE_EVENT", eventId: "ev-chess", decision: "approve" },
      "FORBIDDEN",
    );
  });

  it("модератор не может одобрить собственный ивент, если он не на модерации", () => {
    const state = as(seed(), "u-admin");
    expectFail(
      state,
      { type: "MODERATE_EVENT", eventId: "ev-valorant", decision: "reject" },
      "FORBIDDEN",
    );
  });
});

describe("смена статусов ивента", () => {
  it("отмена ивента сохраняет причину, уведомляет участников и запрещает редактирование", () => {
    const state = as(seed(), "u-admin");
    const beforeNotifications = state.notifications.length;
    const next = must(state, {
      type: "CHANGE_EVENT_STATUS",
      eventId: "ev-valorant",
      status: "CANCELLED",
      reason: "  Болезнь организатора  ",
    });
    const updated = event(next, "ev-valorant");
    expect(updated).toMatchObject({
      status: "CANCELLED",
      cancelReason: "Болезнь организатора",
      cancelledAt: LATER.toISOString(),
    });
    expect(next.auditLog.at(-1)?.action).toBe("EVENT_CANCELLED");
    const fresh = next.notifications.slice(beforeNotifications);
    expect(fresh).toHaveLength(4);
    expect(fresh.map((item) => item.userId).sort()).toEqual(["u-dasha", "u-igor", "u-maxim", "u-sonya"]);
    expect(fresh.every((item) => item.body.includes("Болезнь организатора"))).toBe(true);

    expectFail(
      next,
      { type: "UPDATE_EVENT", eventId: "ev-valorant", input: eventInput(), publish: false },
      "FORBIDDEN",
    );
  });

  it("завершение ивента уведомляет участников", () => {
    const state = as(seed(), "u-member");
    const before = state.notifications.length;
    const next = must(state, { type: "CHANGE_EVENT_STATUS", eventId: "ev-coop", status: "COMPLETED" });
    expect(event(next, "ev-coop")).toMatchObject({ status: "COMPLETED", completedAt: LATER.toISOString() });
    const fresh = next.notifications.slice(before);
    // Пять других участников; автор (u-member) уведомление не получает.
    expect(fresh).toHaveLength(5);
    expect(fresh.every((item) => item.title === "Ивент завершён")).toBe(true);
    expect(next.auditLog.at(-1)?.action).toBe("EVENT_COMPLETED");
  });

  it("отмена причины длиннее 300 символов отклоняется", () => {
    expectFail(
      as(seed(), "u-admin"),
      { type: "CHANGE_EVENT_STATUS", eventId: "ev-valorant", status: "CANCELLED", reason: "x".repeat(301) },
      "VALIDATION_ERROR",
    );
  });

  it("недопустимые переходы и недостаток прав отклоняются", () => {
    expectFail(as(seed(), "u-admin"), { type: "CHANGE_EVENT_STATUS", eventId: "ev-competition", status: "ARCHIVED" }, "FORBIDDEN");
    expectFail(as(seed(), "u-admin"), { type: "CHANGE_EVENT_STATUS", eventId: "ev-anniversary", status: "COMPLETED" }, "FORBIDDEN");
    expectFail(as(seed(), "u-dasha"), { type: "CHANGE_EVENT_STATUS", eventId: "ev-coop", status: "CANCELLED" }, "FORBIDDEN");
    const archived = must(as(seed(), "u-admin"), { type: "CHANGE_EVENT_STATUS", eventId: "ev-artbattle", status: "ARCHIVED" });
    expect(event(archived, "ev-artbattle")).toMatchObject({ status: "ARCHIVED", archivedAt: LATER.toISOString() });
    expectFail(
      archived,
      { type: "UPDATE_EVENT", eventId: "ev-artbattle", input: eventInput({ categoryId: "cat-competitions" }), publish: false },
      "FORBIDDEN",
    );
  });
});

describe("регистрация и заявки", () => {
  it("регистрация на открытый ивент сохраняет ответы и уведомляет организатора и участника", () => {
    const state = seed();
    const before = state.notifications.length;
    const next = must(state, {
      type: "REGISTER_FOR_EVENT",
      eventId: "ev-valorant",
      answers: { "f-riot": "  Nikita#2026 ", "f-rank": "Gold–Platinum", "f-team": "", "f-ready": false },
    });
    expect(next.registrations).toHaveLength(state.registrations.length + 1);
    const registration = next.registrations.at(-1)!;
    expect(registration).toMatchObject({
      eventId: "ev-valorant",
      userId: "u-member",
      answers: { "f-riot": "Nikita#2026", "f-rank": "Gold–Platinum", "f-team": null, "f-ready": false },
    });
    expect(event(next, "ev-valorant").lastActivityAt).toBe(LATER.toISOString());
    const fresh = next.notifications.slice(before);
    expect(fresh.map((item) => item.userId).sort()).toEqual(["u-admin", "u-member"]);
    expect(next.auditLog.at(-1)?.action).toBe("REGISTRATION_CREATED");
  });

  it("нельзя записаться на заполненный ивент", () => {
    const state = as(seed(), "u-igor");
    const result = expectFail(
      as(state, "u-owner"),
      { type: "REGISTER_FOR_EVENT", eventId: "ev-coop", answers: { "f-mic": true, "f-exp": "Новичок" } },
      "REGISTRATION_FULL",
    );
    expect(result.ok).toBe(false);
  });

  it("нельзя записаться дважды", () => {
    expectFail(
      seed(),
      {
        type: "REGISTER_FOR_EVENT",
        eventId: "ev-coop",
        answers: { "f-mic": true, "f-exp": "Новичок", "f-notes": "" },
      },
      "ALREADY_REGISTERED",
    );
  });

  it("ошибки валидации ответов возвращаются с текстом поля", () => {
    const result = expectFail(
      seed(),
      { type: "REGISTER_FOR_EVENT", eventId: "ev-quiz", answers: { "f-teamname": "", "f-people": "", "f-topic": "" } },
      "VALIDATION_ERROR",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain("Сколько вас будет?");
  });

  it("нельзя записаться туда, где регистрация выключена или ивент не опубликован", () => {
    expectFail(
      as(seed(), "u-member"),
      { type: "REGISTER_FOR_EVENT", eventId: "ev-cs2", answers: {} },
      "REGISTRATION_CLOSED",
    );
    expectFail(
      as(seed(), "u-dasha"),
      { type: "REGISTER_FOR_EVENT", eventId: "ev-chess", answers: { "f-lichess": "d", "f-level": "Новичок" } },
      "FORBIDDEN",
    );
    expectFail(
      as(seed(), "u-owner"),
      { type: "REGISTER_FOR_EVENT", eventId: "ev-chess", answers: { "f-lichess": "o", "f-level": "Новичок" } },
      "REGISTRATION_CLOSED",
    );
  });

  it("организатор редактирует заявку, посторонний — нет", () => {
    const state = seed(); // активный — u-member, организатор ev-coop
    const next = must(state, {
      type: "UPDATE_REGISTRATION",
      registrationId: "r-coop-2",
      answers: { "f-nick": "Что-то", "f-mic": true, "f-exp": "Знаю все ловушки", "f-notes": "  Обновлено  " },
    });
    const registration = next.registrations.find((item) => item.id === "r-coop-2")!;
    expect(registration.answers).toMatchObject({
      "f-nick": "Даша",
      "f-exp": "Знаю все ловушки",
      "f-notes": "Обновлено",
    });
    expect(registration.updatedAt).toBe(LATER.toISOString());
    const audit = next.auditLog.at(-1);
    expect(audit?.action).toBe("REGISTRATION_UPDATED");
    expect(audit?.changes.some((change) => change.field === "Опыт в Lethal Company")).toBe(true);
    const fresh = next.notifications.slice(state.notifications.length);
    expect(fresh.some((item) => item.userId === "u-dasha" && item.title === "Заявка обновлена")).toBe(true);

    expectFail(
      as(state, "u-dasha"),
      { type: "UPDATE_REGISTRATION", registrationId: "r-coop-2", answers: { "f-mic": true, "f-exp": "Новичок" } },
      "FORBIDDEN",
    );
    expectFail(state, { type: "UPDATE_REGISTRATION", registrationId: "r-missing", answers: {} }, "REGISTRATION_NOT_FOUND");
  });

  it("ошибка в ответах при редактировании заявки называет поле", () => {
    const result = expectFail(
      seed(),
      { type: "UPDATE_REGISTRATION", registrationId: "r-coop-2", answers: { "f-mic": true, "f-exp": "Новичок", "f-notes": "x".repeat(2001) } },
      "VALIDATION_ERROR",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain("Что стоит взять с собой?");
  });
});

describe("комментарии", () => {
  it("добавление комментария валидирует длину и уведомляет автора ивента", () => {
    const state = seed();
    expectFail(state, { type: "ADD_COMMENT", eventId: "ev-valorant", body: "   " }, "VALIDATION_ERROR");
    expectFail(state, { type: "ADD_COMMENT", eventId: "ev-valorant", body: "x".repeat(1001) }, "VALIDATION_ERROR");

    const next = must(state, { type: "ADD_COMMENT", eventId: "ev-valorant", body: "  Буду участвовать!  " });
    const comment = next.comments.at(-1)!;
    expect(comment).toMatchObject({ eventId: "ev-valorant", authorId: "u-member", body: "Буду участвовать!", editedAt: null });
    expect(next.notifications.at(-1)).toMatchObject({ userId: "u-admin", type: "comment" });
    expect(next.auditLog.at(-1)?.action).toBe("COMMENT_CREATED");
  });

  it("в своём ивенте автор не получает уведомление о собственном комментарии", () => {
    const state = seed();
    const next = must(state, { type: "ADD_COMMENT", eventId: "ev-coop", body: "Комментарий организатора" });
    expect(next.notifications).toHaveLength(state.notifications.length);
  });

  it("в архивном ивенте нельзя комментировать", () => {
    expectFail(
      as(seed(), "u-owner"),
      { type: "ADD_COMMENT", eventId: "ev-anniversary", body: "Привет" },
      "FORBIDDEN",
    );
  });

  it("редактировать можно только свой комментарий, факт правки фиксируется", () => {
    const state = seed(); // c-4 — комментарий u-dasha в ev-coop, c-5 — u-sonya
    expectFail(state, { type: "EDIT_COMMENT", commentId: "c-5", body: "Чужой" }, "FORBIDDEN");
    expectFail(as(state, "u-dasha"), { type: "EDIT_COMMENT", commentId: "c-4", body: "  " }, "VALIDATION_ERROR");
    const next = must(as(state, "u-dasha"), { type: "EDIT_COMMENT", commentId: "c-4", body: "  Исправленный текст  " });
    const comment = next.comments.find((item) => item.id === "c-4")!;
    expect(comment).toMatchObject({ body: "Исправленный текст", editedAt: LATER.toISOString(), updatedAt: LATER.toISOString() });
    expect(next.auditLog.at(-1)?.action).toBe("COMMENT_EDITED");
  });

  it("автор удаляет свой комментарий, администратор — любой и с уведомлением автора", () => {
    const state = seed();
    const own = must(as(state, "u-dasha"), { type: "DELETE_COMMENT", commentId: "c-4" });
    expect(own.comments.find((item) => item.id === "c-4")).toBeUndefined();

    expectFail(as(state, "u-member"), { type: "DELETE_COMMENT", commentId: "c-5" }, "FORBIDDEN");

    const admin = as(state, "u-admin");
    const before = admin.notifications.length;
    const removed = must(admin, { type: "DELETE_COMMENT", commentId: "c-4" });
    expect(removed.comments.find((item) => item.id === "c-4")).toBeUndefined();
    const fresh = removed.notifications.slice(before);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toMatchObject({ userId: "u-dasha", title: "Комментарий удалён", type: "moderation" });
    expect(removed.auditLog.at(-1)?.details).toBe("Удалён модератором.");
  });

  it("нельзя удалять комментарии в архивном ивенте", () => {
    expectFail(as(seed(), "u-owner"), { type: "DELETE_COMMENT", commentId: "c-13" }, "FORBIDDEN");
    expectFail(seed(), { type: "DELETE_COMMENT", commentId: "c-missing" }, "COMMENT_NOT_FOUND");
  });
});

describe("реакции", () => {
  it("одна реакция на пользователя: добавление, смена и снятие по повторному клику", () => {
    const state = as(seed(), "u-dasha"); // у u-dasha уже есть like на ev-valorant
    expect(state.reactions.filter((item) => item.eventId === "ev-valorant" && item.userId === "u-dasha")).toHaveLength(1);

    const changed = must(state, { type: "SET_REACTION", eventId: "ev-valorant", reaction: "fire" });
    const mine = changed.reactions.filter((item) => item.eventId === "ev-valorant" && item.userId === "u-dasha");
    expect(mine).toHaveLength(1);
    expect(mine[0].type).toBe("fire");
    expect(changed.auditLog.at(-1)?.action).toBe("REACTION_CHANGED");

    const removed = must(changed, { type: "SET_REACTION", eventId: "ev-valorant", reaction: "fire" });
    expect(removed.reactions.filter((item) => item.eventId === "ev-valorant" && item.userId === "u-dasha")).toHaveLength(0);
    expect(removed.auditLog.at(-1)?.action).toBe("REACTION_REMOVED");

    const added = must(removed, { type: "SET_REACTION", eventId: "ev-valorant", reaction: "eyes" });
    expect(added.reactions.find((item) => item.eventId === "ev-valorant" && item.userId === "u-dasha")?.type).toBe("eyes");
    expect(added.auditLog.at(-1)?.action).toBe("REACTION_ADDED");
  });

  it("неизвестная реакция и архивный ивент отклоняются", () => {
    expectFail(seed(), { type: "SET_REACTION", eventId: "ev-valorant", reaction: "angry" as never }, "VALIDATION_ERROR");
    expectFail(as(seed(), "u-owner"), { type: "SET_REACTION", eventId: "ev-anniversary", reaction: "like" }, "FORBIDDEN");
  });
});

describe("роли пользователей", () => {
  it("администратор меняет роль участника, получатель уведомляется, аудит пишется", () => {
    const state = as(seed(), "u-admin");
    const before = state.notifications.length;
    const next = must(state, { type: "SET_USER_ROLE", userId: "u-dasha", role: "ADMIN" });
    expect(next.users.find((user) => user.id === "u-dasha")?.role).toBe("ADMIN");
    expect(next.auditLog.at(-1)).toMatchObject({ action: "USER_ROLE_CHANGED", actorId: "u-admin" });
    const fresh = next.notifications.slice(before);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toMatchObject({ userId: "u-dasha", type: "role" });
    expect(fresh[0].body).toContain("администратор");
  });

  it("администратор не может менять владельца, себя и назначать владельца", () => {
    const admin = as(seed(), "u-admin");
    expectFail(admin, { type: "SET_USER_ROLE", userId: "u-owner", role: "MEMBER" }, "FORBIDDEN");
    expectFail(admin, { type: "SET_USER_ROLE", userId: "u-admin", role: "MEMBER" }, "FORBIDDEN");
    expectFail(admin, { type: "SET_USER_ROLE", userId: "u-dasha", role: "OWNER" }, "FORBIDDEN");
  });

  it("владелец повышает и понижает, но не может назначить второго владельца или изменить себя", () => {
    const owner = as(seed(), "u-owner");
    const promoted = must(owner, { type: "SET_USER_ROLE", userId: "u-member", role: "ADMIN" });
    expect(promoted.users.find((user) => user.id === "u-member")?.role).toBe("ADMIN");
    const demoted = must(promoted, { type: "SET_USER_ROLE", userId: "u-admin", role: "MEMBER" });
    expect(demoted.users.find((user) => user.id === "u-admin")?.role).toBe("MEMBER");
    expectFail(owner, { type: "SET_USER_ROLE", userId: "u-owner", role: "MEMBER" }, "FORBIDDEN");
    expectFail(owner, { type: "SET_USER_ROLE", userId: "u-dasha", role: "OWNER" }, "FORBIDDEN");
    expectFail(owner, { type: "SET_USER_ROLE", userId: "u-ghost", role: "ADMIN" }, "USER_NOT_FOUND");
  });

  it("участник не может менять роли", () => {
    expectFail(seed(), { type: "SET_USER_ROLE", userId: "u-dasha", role: "ADMIN" }, "FORBIDDEN");
  });

  it("повторное назначение той же роли не создаёт записей", () => {
    const admin = as(seed(), "u-admin");
    const next = must(admin, { type: "SET_USER_ROLE", userId: "u-dasha", role: "MEMBER" });
    expect(next.auditLog).toHaveLength(admin.auditLog.length);
    expect(next.notifications).toHaveLength(admin.notifications.length);
  });
});

describe("категории", () => {
  it("участник не может управлять категориями", () => {
    expectFail(
      seed(),
      {
        type: "UPSERT_CATEGORY",
        category: {
          id: null,
          name: "Новая",
          description: "",
          memberCanCreate: true,
          memberCanPublish: true,
          moderationRequired: false,
        },
      },
      "FORBIDDEN",
    );
  });

  it("администратор создаёт категорию, роли формируются по флагам", () => {
    const admin = as(seed(), "u-admin");
    const next = must(admin, {
      type: "UPSERT_CATEGORY",
      category: {
        id: null,
        name: "  Настолки  ",
        description: "  Игры за столом  ",
        memberCanCreate: true,
        memberCanPublish: true,
        moderationRequired: true,
      },
    });
    expect(next.categories).toHaveLength(admin.categories.length + 1);
    const created = next.categories.at(-1)!;
    expect(created).toMatchObject({
      name: "Настолки",
      description: "Игры за столом",
      moderationRequired: true,
      createRoles: ["OWNER", "ADMIN", "MEMBER"],
      publishRoles: ["OWNER", "ADMIN"],
    });
    expect(created.id).toMatch(/^cat-/);
    expect(next.auditLog.at(-1)?.action).toBe("CATEGORY_CREATED");
  });

  it("изменение категории фиксирует только изменившиеся правила", () => {
    const admin = as(seed(), "u-admin");
    const next = must(admin, {
      type: "UPSERT_CATEGORY",
      category: {
        id: "cat-quiz",
        name: "Квизы",
        description: "Интеллектуальные вечера и викторины. Создают только администраторы.",
        memberCanCreate: true,
        memberCanPublish: true,
        moderationRequired: false,
      },
    });
    const quiz = next.categories.find((item) => item.id === "cat-quiz")!;
    expect(quiz.createRoles).toEqual(["OWNER", "ADMIN", "MEMBER"]);
    expect(quiz.publishRoles).toEqual(["OWNER", "ADMIN", "MEMBER"]);
    const audit = next.auditLog.at(-1);
    expect(audit?.action).toBe("CATEGORY_UPDATED");
    expect(audit?.changes.map((change) => change.field).sort()).toEqual(
      ["Прямая публикация участниками", "Создание участниками"].sort(),
    );
  });

  it("дубль названия и несуществующий id отклоняются", () => {
    const admin = as(seed(), "u-admin");
    expectFail(
      admin,
      {
        type: "UPSERT_CATEGORY",
        category: { id: null, name: "турниры", description: "", memberCanCreate: true, memberCanPublish: true, moderationRequired: false },
      },
      "VALIDATION_ERROR",
    );
    expectFail(
      admin,
      {
        type: "UPSERT_CATEGORY",
        category: { id: "cat-ghost", name: "Призраки", description: "", memberCanCreate: true, memberCanPublish: true, moderationRequired: false },
      },
      "CATEGORY_NOT_FOUND",
    );
  });
});

describe("настройки платформы", () => {
  it("только владелец может менять настройки", () => {
    expectFail(as(seed(), "u-admin"), { type: "UPDATE_SETTINGS", patch: { communityName: "Новое" } }, "FORBIDDEN");
    expectFail(seed(), { type: "UPDATE_SETTINGS", patch: { communityName: "Новое" } }, "FORBIDDEN");
  });

  it("владелец меняет настройки, аудит содержит только изменившиеся поля", () => {
    const owner = as(seed(), "u-owner");
    const patch = {
      communityName: "2DIV Club",
      discordCheckIntervalMinutes: 45,
      discordMaxRetries: 3,
      discordRetryDelayMs: 2000,
    };
    const next = must(owner, { type: "UPDATE_SETTINGS", patch });
    expect(next.settings.communityName).toBe("2DIV Club");
    expect(next.settings.discordCheckIntervalMinutes).toBe(45);
    const audit = next.auditLog.at(-1);
    expect(audit?.action).toBe("SETTINGS_UPDATED");
    expect(audit?.changes.map((change) => change.field)).toEqual([
      "communityName",
      "discordCheckIntervalMinutes",
    ]);
    expect(next.auditLog).toHaveLength(owner.auditLog.length + 1);
  });

  it("сохранение без изменений не пишет аудит", () => {
    const owner = as(seed(), "u-owner");
    const next = must(owner, { type: "UPDATE_SETTINGS", patch: { communityName: owner.settings.communityName } });
    expect(next.auditLog).toHaveLength(owner.auditLog.length);
  });

  it("некорректные значения отклоняются с VALIDATION_ERROR", () => {
    const owner = as(seed(), "u-owner");
    expectFail(owner, { type: "UPDATE_SETTINGS", patch: { communityName: "A" } }, "VALIDATION_ERROR");
    expectFail(owner, { type: "UPDATE_SETTINGS", patch: { discordGuildId: "123" } }, "VALIDATION_ERROR");
    expectFail(owner, { type: "UPDATE_SETTINGS", patch: { discordMaxRetries: 99 } }, "VALIDATION_ERROR");
    expectFail(owner, { type: "UPDATE_SETTINGS", patch: { timezone: "Nowhere/City" } }, "VALIDATION_ERROR");
  });

  it("изменение названия сообщества отражается в состоянии", () => {
    const owner = as(seed(), "u-owner");
    const next = must(owner, { type: "UPDATE_SETTINGS", patch: { communityName: "2DIV Esports" } });
    expect(next.settings.communityName).toBe("2DIV Esports");
  });
});
