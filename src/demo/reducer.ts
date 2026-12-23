import {
  COVERS,
  FIELD_TYPE_LABELS,
  REACTIONS,
  REACTION_TYPES,
  ROLE_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import { formatAnswer, formatEventDate, truncate } from "@/shared/format";
import {
  canCreateEvent,
  canDeleteComment,
  canEditComment,
  canEditEvent,
  canManageRegistrations,
  canManageSettings,
  canModerateEvent,
  canReactOrComment,
  canTransitionStatus,
  canViewEvent,
  getPublishPolicy,
  getRoleChangeError,
  isAdminOrOwner,
} from "@/demo/permissions";
import type {
  AuditChange,
  AuditEntityType,
  AuditResult,
  Category,
  DemoAction,
  DemoActionResult,
  DemoEvent,
  DemoNotification,
  DemoState,
  DemoUser,
  EventInput,
  EventStatus,
  ModerationState,
  NotificationType,
  RegistrationField,
} from "@/demo/types";
import type { ValidationResult } from "@/demo/validation";
import {
  getFieldDisplayValue,
  validateCategoryInput,
  validateEventInput,
  validateRegistrationAnswers,
  validateSettingsPatch,
} from "@/demo/validation";

class DemoRuleError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DemoRuleError";
    this.code = code;
  }
}

function assertRule(condition: unknown, code: string, message: string): asserts condition {
  if (!condition) throw new DemoRuleError(code, message);
}

function newId(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
}

function firstError(errors: Record<string, string>): string {
  return Object.values(errors)[0] ?? "Проверьте заполнение формы.";
}

function requireValid<T>(result: ValidationResult<T>): T {
  if (!result.ok) throw new DemoRuleError("VALIDATION_ERROR", firstError(result.errors));
  return result.value;
}

function getActiveUser(state: DemoState): DemoUser {
  const user = state.users.find((u) => u.id === state.activeUserId);
  if (!user) throw new DemoRuleError("NO_ACTIVE_USER", "Активный пользователь не найден.");
  return user;
}

function findEvent(state: DemoState, eventId: string): DemoEvent {
  const event = state.events.find((e) => e.id === eventId);
  assertRule(event, "EVENT_NOT_FOUND", "Ивент не найден.");
  return event;
}

function findCategory(state: DemoState, categoryId: string): Category {
  const category = state.categories.find((c) => c.id === categoryId);
  assertRule(category, "CATEGORY_NOT_FOUND", "Категория не найдена.");
  return category;
}

function pushNotification(
  state: DemoState,
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  eventId: string | null,
  createdAt: string,
): void {
  const user = state.users.find((u) => u.id === userId);
  if (!user || !user.notificationsEnabled) return;
  const notification: DemoNotification = {
    id: newId("n"),
    userId,
    type,
    title,
    body,
    eventId,
    createdAt,
    readAt: null,
  };
  state.notifications.push(notification);
}

function notifyModerators(
  state: DemoState,
  event: DemoEvent,
  actor: DemoUser,
  createdAt: string,
  text: string,
): void {
  for (const user of state.users) {
    if (user.id === actor.id) continue;
    if (user.role !== "OWNER" && user.role !== "ADMIN") continue;
    pushNotification(state, user.id, "moderation", "Ивент ждёт модерации", text, event.id, createdAt);
  }
}

interface AuditInput {
  actor: DemoUser | null;
  actorLabel?: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string | null;
  entityLabel: string;
  changes?: AuditChange[];
  result?: AuditResult;
  details?: string | null;
  createdAt: string;
}

function pushAudit(state: DemoState, input: AuditInput): void {
  state.auditLog.push({
    id: newId("a"),
    actorId: input.actor ? input.actor.id : null,
    actorLabel: input.actor ? input.actor.displayName : input.actorLabel ?? "Система",
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    entityLabel: input.entityLabel,
    createdAt: input.createdAt,
    changes: input.changes ?? [],
    result: input.result ?? "SUCCESS",
    details: input.details ?? null,
  });
}

function imageLabel(src: string | null): string {
  const cover = COVERS.find((c) => c.src === src);
  return cover ? cover.label : "Без обложки";
}

function fieldsLabel(fields: RegistrationField[]): string {
  if (fields.length === 0) return "Нет полей";
  return fields.map((f) => `${f.label} (${FIELD_TYPE_LABELS[f.type]})`).join(", ");
}

function eventSnapshotChanges(before: DemoEvent, after: DemoEvent, categories: Category[]): AuditChange[] {
  const changes: AuditChange[] = [];
  const add = (field: string, from: string, to: string): void => {
    if (from !== to) changes.push({ field, from, to });
  };

  add("Название", before.title, after.title);
  add("Описание", truncate(before.description, 70), truncate(after.description, 70));
  if (before.categoryId !== after.categoryId) {
    add(
      "Категория",
      categories.find((c) => c.id === before.categoryId)?.name ?? "—",
      categories.find((c) => c.id === after.categoryId)?.name ?? "—",
    );
  }
  add("Обложка", imageLabel(before.image), imageLabel(after.image));
  add(
    "Дата и время",
    formatEventDate(before.date, before.time),
    formatEventDate(after.date, after.time),
  );
  add("Регистрация", before.registrationEnabled ? "Включена" : "Выключена", after.registrationEnabled ? "Включена" : "Выключена");
  add(
    "Лимит участников",
    before.registrationLimit === null ? "Без лимита" : String(before.registrationLimit),
    after.registrationLimit === null ? "Без лимита" : String(after.registrationLimit),
  );
  add("Поля регистрации", fieldsLabel(before.registrationFields), fieldsLabel(after.registrationFields));
  return changes;
}

function transitionDraftToPublished(
  event: DemoEvent,
  nowIso: string,
): void {
  event.status = "PUBLISHED";
  event.moderationState = "APPROVED";
  event.moderationNote = null;
  event.publishedAt = event.publishedAt ?? nowIso;
  event.completedAt = null;
  event.cancelledAt = null;
  event.archivedAt = null;
  event.cancelReason = null;
}

function applyActionInternal(state: DemoState, action: DemoAction, now: Date): void {
  const nowIso = now.toISOString();

  switch (action.type) {
    case "SET_ACTIVE_USER": {
      const user = state.users.find((u) => u.id === action.userId);
      assertRule(user, "USER_NOT_FOUND", "Демо-пользователь не найден.");
      state.activeUserId = user.id;
      return;
    }

    case "UPDATE_PROFILE": {
      const actor = getActiveUser(state);
      const bio = String(action.bio ?? "").trim();
      assertRule(bio.length <= 280, "VALIDATION_ERROR", "Биография не должна превышать 280 символов.");
      if (actor.bio === bio) return;
      const previous = actor.bio;
      actor.bio = bio;
      pushAudit(state, {
        actor,
        action: "USER_PROFILE_UPDATED",
        entityType: "USER",
        entityId: actor.id,
        entityLabel: actor.displayName,
        changes: [{ field: "bio", from: previous ? truncate(previous, 60) : "—", to: bio ? truncate(bio, 60) : "—" }],
        createdAt: nowIso,
      });
      return;
    }

    case "SET_NOTIFICATIONS_ENABLED": {
      const actor = getActiveUser(state);
      const enabled = Boolean(action.enabled);
      if (actor.notificationsEnabled === enabled) return;
      const previous = actor.notificationsEnabled;
      actor.notificationsEnabled = enabled;
      pushAudit(state, {
        actor,
        action: "USER_NOTIFICATIONS_UPDATED",
        entityType: "USER",
        entityId: actor.id,
        entityLabel: actor.displayName,
        changes: [{ field: "notificationsEnabled", from: previous ? "Включены" : "Отключены", to: enabled ? "Включены" : "Отключены" }],
        createdAt: nowIso,
      });
      return;
    }

    case "MARK_NOTIFICATION_READ": {
      const actor = getActiveUser(state);
      const notification = state.notifications.find(
        (n) => n.id === action.notificationId && n.userId === actor.id,
      );
      assertRule(notification, "NOTIFICATION_NOT_FOUND", "Уведомление не найдено.");
      if (!notification.readAt) notification.readAt = nowIso;
      return;
    }

    case "MARK_ALL_NOTIFICATIONS_READ": {
      const actor = getActiveUser(state);
      for (const notification of state.notifications) {
        if (notification.userId === actor.id && !notification.readAt) notification.readAt = nowIso;
      }
      return;
    }

    case "CREATE_EVENT": {
      const actor = getActiveUser(state);
      const input: EventInput = requireValid(validateEventInput(action.input, state.categories));
      const category = findCategory(state, input.categoryId);
      assertRule(canCreateEvent(actor, category), "FORBIDDEN", "В этой категории вы не можете создавать ивенты.");

      let status: EventStatus = "DRAFT";
      let moderationState: ModerationState = "NONE";
      let publishedAt: string | null = null;
      let outcome: "DRAFT" | "PUBLISHED" | "SUBMITTED" = "DRAFT";

      if (action.publish) {
        const policy = getPublishPolicy(actor, category);
        assertRule(
          policy !== "FORBIDDEN",
          "PUBLISH_FORBIDDEN",
          "В этой категории у вас нет права публиковать ивенты. Сохраните черновик.",
        );
        if (policy === "DIRECT") {
          status = "PUBLISHED";
          moderationState = "APPROVED";
          publishedAt = nowIso;
          outcome = "PUBLISHED";
        } else {
          moderationState = "PENDING";
          outcome = "SUBMITTED";
        }
      }

      const event: DemoEvent = {
        id: newId("ev"),
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        authorId: actor.id,
        image: input.image,
        date: input.date,
        time: input.time,
        registrationEnabled: input.registrationEnabled,
        registrationLimit: input.registrationLimit,
        registrationFields: input.registrationFields,
        status,
        moderationState,
        moderationNote: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        publishedAt,
        completedAt: null,
        cancelledAt: null,
        archivedAt: null,
        cancelReason: null,
        lastActivityAt: nowIso,
      };
      state.events.push(event);
      pushAudit(state, {
        actor,
        action: "EVENT_CREATED",
        entityType: "EVENT",
        entityId: event.id,
        entityLabel: event.title,
        changes: [
          { field: "Категория", from: "—", to: category.name },
          { field: "Статус", from: "—", to: STATUS_LABELS[status] },
        ],
        createdAt: nowIso,
      });

      if (outcome === "PUBLISHED") {
        pushAudit(state, {
          actor,
          action: "EVENT_PUBLISHED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [{ field: "status", from: "Черновик", to: "Опубликован" }],
          createdAt: nowIso,
        });
      } else if (outcome === "SUBMITTED") {
        pushAudit(state, {
          actor,
          action: "EVENT_SUBMITTED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [{ field: "moderationState", from: "—", to: "На модерации" }],
          details: "Ивент отправлен на модерацию.",
          createdAt: nowIso,
        });
        notifyModerators(
          state,
          event,
          actor,
          nowIso,
          `${actor.displayName} отправил «${event.title}» на проверку.`,
        );
      }
      return;
    }

    case "UPDATE_EVENT": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      assertRule(canEditEvent(actor, event), "FORBIDDEN", "Вы не можете редактировать этот ивент.");
      const input: EventInput = requireValid(validateEventInput(action.input, state.categories));
      const category = findCategory(state, input.categoryId);

      if (input.categoryId !== event.categoryId) {
        assertRule(
          canCreateEvent(actor, category),
          "FORBIDDEN",
          "Вы не можете перенести ивент в эту категорию.",
        );
      }

      const before: DemoEvent = { ...event };
      event.title = input.title;
      event.description = input.description;
      event.categoryId = input.categoryId;
      event.image = input.image;
      event.date = input.date;
      event.time = input.time;
      event.registrationEnabled = input.registrationEnabled;
      event.registrationLimit = input.registrationLimit;
      event.registrationFields = input.registrationFields;
      event.updatedAt = nowIso;
      event.lastActivityAt = nowIso;

      const changes = eventSnapshotChanges(before, event, state.categories);
      let outcome: "NONE" | "PUBLISHED" | "SUBMITTED" | "WITHDRAWN" = "NONE";

      if (event.status === "DRAFT") {
        if (before.moderationState === "PENDING") {
          if (action.publish) {
            event.moderationState = "PENDING";
          } else {
            event.moderationState = "NONE";
            outcome = "WITHDRAWN";
          }
        } else if (action.publish) {
          const policy = getPublishPolicy(actor, category);
          assertRule(
            policy !== "FORBIDDEN",
            "PUBLISH_FORBIDDEN",
            "В этой категории у вас нет права публиковать ивенты. Сохраните черновик.",
          );
          if (policy === "DIRECT") {
            transitionDraftToPublished(event, nowIso);
            outcome = "PUBLISHED";
          } else {
            event.moderationState = "PENDING";
            event.moderationNote = null;
            outcome = "SUBMITTED";
          }
        } else if (before.moderationState === "REJECTED") {
          event.moderationState = "REJECTED";
        } else {
          event.moderationState = "NONE";
        }
      }

      pushAudit(state, {
        actor,
        action: "EVENT_UPDATED",
        entityType: "EVENT",
        entityId: event.id,
        entityLabel: event.title,
        changes,
        createdAt: nowIso,
      });

      if (outcome === "PUBLISHED") {
        pushAudit(state, {
          actor,
          action: "EVENT_PUBLISHED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [{ field: "status", from: "Черновик", to: "Опубликован" }],
          createdAt: nowIso,
        });
        if (actor.id !== event.authorId) {
          pushNotification(
            state,
            event.authorId,
            "moderation",
            "Ивент опубликован",
            `«${event.title}» опубликован администратором.`,
            event.id,
            nowIso,
          );
        }
      } else if (outcome === "SUBMITTED") {
        pushAudit(state, {
          actor,
          action: "EVENT_SUBMITTED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [{ field: "moderationState", from: before.moderationState === "REJECTED" ? "Отклонён" : "—", to: "На модерации" }],
          createdAt: nowIso,
        });
        notifyModerators(
          state,
          event,
          actor,
          nowIso,
          `${actor.displayName} отправил «${event.title}» на проверку.`,
        );
      } else if (outcome === "WITHDRAWN") {
        pushAudit(state, {
          actor,
          action: "EVENT_UPDATED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [],
          details: "Ивент возвращён в черновик автором.",
          createdAt: nowIso,
        });
      }
      return;
    }

    case "MODERATE_EVENT": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      assertRule(
        canModerateEvent(actor, event),
        "FORBIDDEN",
        "Ивент не находится на модерации или у вас недостаточно прав.",
      );
      const author = state.users.find((u) => u.id === event.authorId);

      if (action.decision === "approve") {
        transitionDraftToPublished(event, nowIso);
        event.updatedAt = nowIso;
        event.lastActivityAt = nowIso;
        pushAudit(state, {
          actor,
          action: "EVENT_APPROVED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [
            { field: "moderationState", from: "На модерации", to: "Одобрен" },
            { field: "status", from: "Черновик", to: "Опубликован" },
          ],
          createdAt: nowIso,
        });
        if (author && author.id !== actor.id) {
          pushNotification(
            state,
            author.id,
            "moderation",
            "Ивент одобрен",
            `«${event.title}» опубликован и уже виден участникам.`,
            event.id,
            nowIso,
          );
        }
      } else {
        const note = String(action.note ?? "").trim();
        assertRule(note.length <= 300, "VALIDATION_ERROR", "Комментарий к отклонению — не более 300 символов.");
        event.moderationState = "REJECTED";
        event.moderationNote = note || null;
        event.status = "DRAFT";
        event.updatedAt = nowIso;
        pushAudit(state, {
          actor,
          action: "EVENT_REJECTED",
          entityType: "EVENT",
          entityId: event.id,
          entityLabel: event.title,
          changes: [{ field: "moderationState", from: "На модерации", to: "Отклонён" }],
          details: note || "Без комментария.",
          createdAt: nowIso,
        });
        if (author && author.id !== actor.id) {
          pushNotification(
            state,
            author.id,
            "moderation",
            "Ивент отклонён",
            note
              ? `«${event.title}» отклонён. Причина: ${note}`
              : `«${event.title}» отклонён. Исправьте описание и отправьте снова.`,
            event.id,
            nowIso,
          );
        }
      }
      return;
    }

    case "CHANGE_EVENT_STATUS": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      const target = action.status;
      assertRule(
        canTransitionStatus(actor, event, target),
        "FORBIDDEN",
        event.moderationState === "PENDING"
          ? "Ивент на модерации нельзя архивировать — сначала примите решение по модерации."
          : "Этот переход статуса недоступен.",
      );
      const reason = String(action.reason ?? "").trim();
      assertRule(reason.length <= 300, "VALIDATION_ERROR", "Комментарий — не более 300 символов.");
      const previous = event.status;
      event.status = target;
      event.updatedAt = nowIso;
      event.lastActivityAt = nowIso;

      let auditAction = "EVENT_UPDATED";
      let details: string | null = null;
      if (target === "COMPLETED") {
        event.completedAt = nowIso;
        auditAction = "EVENT_COMPLETED";
      } else if (target === "CANCELLED") {
        event.cancelledAt = nowIso;
        event.cancelReason = reason || null;
        auditAction = "EVENT_CANCELLED";
        details = reason || null;
      } else {
        event.archivedAt = nowIso;
        auditAction = "EVENT_ARCHIVED";
      }

      pushAudit(state, {
        actor,
        action: auditAction,
        entityType: "EVENT",
        entityId: event.id,
        entityLabel: event.title,
        changes: [{ field: "status", from: STATUS_LABELS[previous], to: STATUS_LABELS[target] }],
        details,
        createdAt: nowIso,
      });

      if (target === "CANCELLED" || target === "COMPLETED") {
        const participantIds = new Set(
          state.registrations.filter((r) => r.eventId === event.id).map((r) => r.userId),
        );
        participantIds.delete(actor.id);
        for (const userId of participantIds) {
          if (target === "CANCELLED") {
            pushNotification(
              state,
              userId,
              "event_status",
              "Ивент отменён",
              reason ? `«${event.title}» отменён. Причина: ${reason}` : `«${event.title}» отменён организатором.`,
              event.id,
              nowIso,
            );
          } else {
            pushNotification(
              state,
              userId,
              "event_status",
              "Ивент завершён",
              `«${event.title}» завершён. Спасибо за участие!`,
              event.id,
              nowIso,
            );
          }
        }
      }
      return;
    }

    case "REGISTER_FOR_EVENT": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      assertRule(canViewEvent(actor, event), "FORBIDDEN", "Ивент недоступен.");
      assertRule(event.registrationEnabled, "REGISTRATION_CLOSED", "Регистрация на этот ивент не проводится.");
      assertRule(event.status === "PUBLISHED", "REGISTRATION_CLOSED", "Регистрация доступна только для опубликованных ивентов.");
      assertRule(
        event.moderationState !== "PENDING" && event.moderationState !== "REJECTED",
        "REGISTRATION_CLOSED",
        "Регистрация на этот ивент закрыта.",
      );

      const eventRegistrations = state.registrations.filter((r) => r.eventId === event.id);
      assertRule(
        !eventRegistrations.some((r) => r.userId === actor.id),
        "ALREADY_REGISTERED",
        "Вы уже зарегистрированы на этот ивент.",
      );
      assertRule(
        event.registrationLimit === null || eventRegistrations.length < event.registrationLimit,
        "REGISTRATION_FULL",
        "Свободных мест не осталось.",
      );

      const validated = validateRegistrationAnswers(event.registrationFields, actor, action.answers);
      if (!validated.ok) {
        const firstKey = Object.keys(validated.errors)[0];
        const field = event.registrationFields.find((f) => f.id === firstKey);
        throw new DemoRuleError(
          "VALIDATION_ERROR",
          field ? `«${field.label}»: ${validated.errors[firstKey]}` : firstError(validated.errors),
        );
      }

      const registration = {
        id: newId("r"),
        eventId: event.id,
        userId: actor.id,
        answers: validated.value,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.registrations.push(registration);
      event.lastActivityAt = nowIso;

      pushAudit(state, {
        actor,
        action: "REGISTRATION_CREATED",
        entityType: "REGISTRATION",
        entityId: registration.id,
        entityLabel: `Заявка · ${event.title}`,
        changes: [
          { field: "Участник", from: "—", to: actor.displayName },
          { field: "Ивент", from: "—", to: truncate(event.title, 60) },
        ],
        createdAt: nowIso,
      });

      if (event.authorId !== actor.id) {
        pushNotification(
          state,
          event.authorId,
          "registration",
          "Новая заявка",
          `${actor.displayName} зарегистрировался на «${event.title}».`,
          event.id,
          nowIso,
        );
      }
      pushNotification(
        state,
        actor.id,
        "registration",
        "Вы зарегистрированы",
        `Вы записались на «${event.title}».`,
        event.id,
        nowIso,
      );
      return;
    }

    case "UPDATE_REGISTRATION": {
      const actor = getActiveUser(state);
      const registration = state.registrations.find((r) => r.id === action.registrationId);
      assertRule(registration, "REGISTRATION_NOT_FOUND", "Заявка не найдена.");
      const event = findEvent(state, registration.eventId);
      assertRule(
        canManageRegistrations(actor, event),
        "FORBIDDEN",
        "Редактировать заявки может только организатор или администратор.",
      );
      const participant = state.users.find((u) => u.id === registration.userId);
      assertRule(participant, "USER_NOT_FOUND", "Участник заявки не найден.");

      const validated = validateRegistrationAnswers(event.registrationFields, participant, action.answers);
      if (!validated.ok) {
        const firstKey = Object.keys(validated.errors)[0];
        const field = event.registrationFields.find((f) => f.id === firstKey);
        throw new DemoRuleError(
          "VALIDATION_ERROR",
          field ? `«${field.label}»: ${validated.errors[firstKey]}` : firstError(validated.errors),
        );
      }

      const changes: AuditChange[] = [];
      for (const field of event.registrationFields) {
        const from = formatAnswer(field, registration.answers[field.id]);
        const to = getFieldDisplayValue(field, validated.value[field.id]);
        if (from !== to) changes.push({ field: field.label, from: truncate(from, 60), to: truncate(to, 60) });
      }

      registration.answers = validated.value;
      registration.updatedAt = nowIso;
      event.lastActivityAt = nowIso;

      pushAudit(state, {
        actor,
        action: "REGISTRATION_UPDATED",
        entityType: "REGISTRATION",
        entityId: registration.id,
        entityLabel: `Заявка · ${participant.displayName} · ${event.title}`,
        changes,
        createdAt: nowIso,
      });

      if (participant.id !== actor.id) {
        pushNotification(
          state,
          participant.id,
          "registration",
          "Заявка обновлена",
          `Организатор изменил данные вашей заявки на «${event.title}».`,
          event.id,
          nowIso,
        );
      }
      return;
    }

    case "ADD_COMMENT": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      assertRule(canReactOrComment(actor, event), "FORBIDDEN", "Комментирование недоступно для этого ивента.");
      const body = String(action.body ?? "").trim();
      assertRule(body.length >= 1, "VALIDATION_ERROR", "Комментарий не может быть пустым.");
      assertRule(body.length <= 1000, "VALIDATION_ERROR", "Комментарий не должен превышать 1000 символов.");

      const comment = {
        id: newId("c"),
        eventId: event.id,
        authorId: actor.id,
        body,
        createdAt: nowIso,
        updatedAt: nowIso,
        editedAt: null,
      };
      state.comments.push(comment);
      event.lastActivityAt = nowIso;

      pushAudit(state, {
        actor,
        action: "COMMENT_CREATED",
        entityType: "COMMENT",
        entityId: comment.id,
        entityLabel: `Комментарий к «${truncate(event.title, 50)}»`,
        changes: [{ field: "Текст", from: "—", to: truncate(body, 80) }],
        createdAt: nowIso,
      });

      if (event.authorId !== actor.id) {
        pushNotification(
          state,
          event.authorId,
          "comment",
          "Новый комментарий",
          `${actor.displayName} оставил комментарий к «${event.title}».`,
          event.id,
          nowIso,
        );
      }
      return;
    }

    case "EDIT_COMMENT": {
      const actor = getActiveUser(state);
      const comment = state.comments.find((c) => c.id === action.commentId);
      assertRule(comment, "COMMENT_NOT_FOUND", "Комментарий не найден.");
      const event = findEvent(state, comment.eventId);
      assertRule(canEditComment(actor, event, comment), "FORBIDDEN", "Редактировать можно только свой комментарий.");
      const body = String(action.body ?? "").trim();
      assertRule(body.length >= 1, "VALIDATION_ERROR", "Комментарий не может быть пустым.");
      assertRule(body.length <= 1000, "VALIDATION_ERROR", "Комментарий не должен превышать 1000 символов.");
      if (body === comment.body) return;
      const previous = comment.body;
      comment.body = body;
      comment.updatedAt = nowIso;
      comment.editedAt = nowIso;
      event.lastActivityAt = nowIso;

      pushAudit(state, {
        actor,
        action: "COMMENT_EDITED",
        entityType: "COMMENT",
        entityId: comment.id,
        entityLabel: `Комментарий к «${truncate(event.title, 50)}»`,
        changes: [{ field: "Текст", from: truncate(previous, 80), to: truncate(body, 80) }],
        createdAt: nowIso,
      });
      return;
    }

    case "DELETE_COMMENT": {
      const actor = getActiveUser(state);
      const index = state.comments.findIndex((c) => c.id === action.commentId);
      assertRule(index >= 0, "COMMENT_NOT_FOUND", "Комментарий не найден.");
      const comment = state.comments[index];
      const event = findEvent(state, comment.eventId);
      assertRule(canDeleteComment(actor, event, comment), "FORBIDDEN", "У вас нет прав удалить этот комментарий.");
      state.comments.splice(index, 1);
      event.lastActivityAt = nowIso;

      pushAudit(state, {
        actor,
        action: "COMMENT_DELETED",
        entityType: "COMMENT",
        entityId: comment.id,
        entityLabel: `Комментарий к «${truncate(event.title, 50)}»`,
        changes: [{ field: "Текст", from: truncate(comment.body, 80), to: "—" }],
        details: comment.authorId !== actor.id ? "Удалён модератором." : null,
        createdAt: nowIso,
      });

      if (comment.authorId !== actor.id) {
        pushNotification(
          state,
          comment.authorId,
          "moderation",
          "Комментарий удалён",
          `Ваш комментарий к «${event.title}» удалён модератором.`,
          event.id,
          nowIso,
        );
      }
      return;
    }

    case "SET_REACTION": {
      const actor = getActiveUser(state);
      const event = findEvent(state, action.eventId);
      assertRule(canReactOrComment(actor, event), "FORBIDDEN", "Реакции недоступны для этого ивента.");
      assertRule(REACTION_TYPES.includes(action.reaction), "VALIDATION_ERROR", "Неизвестный тип реакции.");
      const existing = state.reactions.find((r) => r.eventId === event.id && r.userId === actor.id);
      const typeLabel = (type: keyof typeof REACTIONS): string => `${REACTIONS[type].emoji} ${REACTIONS[type].label}`;

      if (existing && existing.type === action.reaction) {
        const oldType = existing.type;
        state.reactions = state.reactions.filter((r) => !(r.eventId === event.id && r.userId === actor.id));
        event.lastActivityAt = nowIso;
        pushAudit(state, {
          actor,
          action: "REACTION_REMOVED",
          entityType: "REACTION",
          entityId: `${event.id}:${actor.id}`,
          entityLabel: `Реакция на «${truncate(event.title, 50)}»`,
          changes: [{ field: "Тип", from: typeLabel(oldType), to: "—" }],
          createdAt: nowIso,
        });
      } else if (existing) {
        const oldType = existing.type;
        existing.type = action.reaction;
        existing.createdAt = nowIso;
        event.lastActivityAt = nowIso;
        pushAudit(state, {
          actor,
          action: "REACTION_CHANGED",
          entityType: "REACTION",
          entityId: `${event.id}:${actor.id}`,
          entityLabel: `Реакция на «${truncate(event.title, 50)}»`,
          changes: [{ field: "Тип", from: typeLabel(oldType), to: typeLabel(action.reaction) }],
          createdAt: nowIso,
        });
      } else {
        state.reactions.push({ eventId: event.id, userId: actor.id, type: action.reaction, createdAt: nowIso });
        event.lastActivityAt = nowIso;
        pushAudit(state, {
          actor,
          action: "REACTION_ADDED",
          entityType: "REACTION",
          entityId: `${event.id}:${actor.id}`,
          entityLabel: `Реакция на «${truncate(event.title, 50)}»`,
          changes: [{ field: "Тип", from: "—", to: typeLabel(action.reaction) }],
          createdAt: nowIso,
        });
      }
      return;
    }

    case "SET_USER_ROLE": {
      const actor = getActiveUser(state);
      const target = state.users.find((u) => u.id === action.userId);
      assertRule(target, "USER_NOT_FOUND", "Пользователь не найден.");
      const error = getRoleChangeError(actor, target, action.role);
      assertRule(!error, "FORBIDDEN", error ?? "Недостаточно прав.");
      if (target.role === action.role) return;
      const previous = target.role;
      target.role = action.role;
      pushAudit(state, {
        actor,
        action: "USER_ROLE_CHANGED",
        entityType: "USER",
        entityId: target.id,
        entityLabel: target.displayName,
        changes: [{ field: "role", from: ROLE_LABELS[previous], to: ROLE_LABELS[action.role] }],
        createdAt: nowIso,
      });
      if (target.id !== actor.id) {
        pushNotification(
          state,
          target.id,
          "role",
          "Ваша роль изменена",
          `Теперь вы — ${ROLE_LABELS[action.role].toLowerCase()}.`,
          null,
          nowIso,
        );
      }
      return;
    }

    case "UPSERT_CATEGORY": {
      const actor = getActiveUser(state);
      assertRule(isAdminOrOwner(actor), "FORBIDDEN", "Управлять категориями могут только владелец и администраторы.");
      const existing = action.category.id
        ? state.categories.find((c) => c.id === action.category.id)
        : undefined;
      if (action.category.id) {
        assertRule(existing, "CATEGORY_NOT_FOUND", "Категория не найдена.");
      }
      const value = requireValid(validateCategoryInput(action.category, state.categories, existing?.id ?? null));
      const createRoles: Category["createRoles"] = value.memberCanCreate
        ? ["OWNER", "ADMIN", "MEMBER"]
        : ["OWNER", "ADMIN"];
      const publishRoles: Category["publishRoles"] = value.memberCanPublish
        ? ["OWNER", "ADMIN", "MEMBER"]
        : ["OWNER", "ADMIN"];

      if (!existing) {
        state.categories.push({
          id: newId("cat"),
          name: value.name,
          description: value.description,
          createRoles,
          publishRoles,
          moderationRequired: value.moderationRequired,
        });
        pushAudit(state, {
          actor,
          action: "CATEGORY_CREATED",
          entityType: "CATEGORY",
          entityId: null,
          entityLabel: value.name,
          changes: [
            { field: "Название", from: "—", to: value.name },
            { field: "Создание участниками", from: "—", to: value.memberCanCreate ? "Разрешено" : "Запрещено" },
            { field: "Модерация", from: "—", to: value.moderationRequired ? "Требуется" : "Не требуется" },
          ],
          createdAt: nowIso,
        });
      } else {
        const changes: AuditChange[] = [];
        const oldMemberCanCreate = existing.createRoles.includes("MEMBER");
        const oldMemberCanPublish = existing.publishRoles.includes("MEMBER");
        if (existing.name !== value.name) changes.push({ field: "Название", from: existing.name, to: value.name });
        if (existing.description !== value.description) {
          changes.push({ field: "Описание", from: existing.description || "—", to: value.description || "—" });
        }
        if (oldMemberCanCreate !== value.memberCanCreate) {
          changes.push({ field: "Создание участниками", from: oldMemberCanCreate ? "Разрешено" : "Запрещено", to: value.memberCanCreate ? "Разрешено" : "Запрещено" });
        }
        if (oldMemberCanPublish !== value.memberCanPublish) {
          changes.push({ field: "Прямая публикация участниками", from: oldMemberCanPublish ? "Разрешена" : "Запрещена", to: value.memberCanPublish ? "Разрешена" : "Запрещена" });
        }
        if (existing.moderationRequired !== value.moderationRequired) {
          changes.push({ field: "Модерация", from: existing.moderationRequired ? "Требуется" : "Не требуется", to: value.moderationRequired ? "Требуется" : "Не требуется" });
        }
        existing.name = value.name;
        existing.description = value.description;
        existing.createRoles = createRoles;
        existing.publishRoles = publishRoles;
        existing.moderationRequired = value.moderationRequired;
        pushAudit(state, {
          actor,
          action: "CATEGORY_UPDATED",
          entityType: "CATEGORY",
          entityId: existing.id,
          entityLabel: value.name,
          changes,
          createdAt: nowIso,
        });
      }
      return;
    }

    case "UPDATE_SETTINGS": {
      const actor = getActiveUser(state);
      assertRule(canManageSettings(actor), "FORBIDDEN", "Изменять настройки платформы может только владелец сообщества.");
      const value = requireValid(validateSettingsPatch(state.settings, action.patch));
      const current = state.settings;
      const changes: AuditChange[] = [];
      const add = (field: string, from: string, to: string): void => {
        if (from !== to) changes.push({ field, from, to });
      };
      const rolesLabel = (roles: { id: string; label: string }[]): string =>
        roles.length ? roles.map((r) => `${r.label || "Без подписи"} (${r.id})`).join(", ") : "Не заданы";

      add("communityName", current.communityName, value.communityName);
      add("timezone", current.timezone, value.timezone);
      add("discordGuildId", current.discordGuildId || "—", value.discordGuildId || "—");
      add("discordAllowedRoles", rolesLabel(current.discordAllowedRoles), rolesLabel(value.discordAllowedRoles));
      add("discordBackgroundCheckEnabled", current.discordBackgroundCheckEnabled ? "Включена" : "Отключена", value.discordBackgroundCheckEnabled ? "Включена" : "Отключена");
      add("discordCheckIntervalMinutes", String(current.discordCheckIntervalMinutes), String(value.discordCheckIntervalMinutes));
      add("discordMaxRetries", String(current.discordMaxRetries), String(value.discordMaxRetries));
      add("discordRetryDelayMs", String(current.discordRetryDelayMs), String(value.discordRetryDelayMs));

      if (changes.length === 0) return;
      state.settings = value;
      pushAudit(state, {
        actor,
        action: "SETTINGS_UPDATED",
        entityType: "SETTINGS",
        entityId: null,
        entityLabel: "Настройки платформы",
        changes,
        createdAt: nowIso,
      });
      return;
    }

    default: {
      const exhaustive: never = action;
      throw new DemoRuleError("UNKNOWN_ACTION", `Неизвестное действие: ${String(exhaustive)}`);
    }
  }
}

export function applyAction(
  state: DemoState,
  action: DemoAction,
  now: Date = new Date(),
): DemoActionResult {
  try {
    const next = structuredClone(state);
    applyActionInternal(next, action, now);
    return { ok: true, state: next };
  } catch (error) {
    if (error instanceof DemoRuleError) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    throw error;
  }
}

