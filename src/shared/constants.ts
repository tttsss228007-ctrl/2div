import type { EventStatus, FieldType, ModerationState, ReactionType, ReactionTypeMap, Role } from "@/demo/types";

export const COMMUNITY_FALLBACK_NAME = "2DIV";

export const COVERS = [
  { id: "winter-cup", label: "Зимний кубок", src: "/demo/covers/winter-cup.svg" },
  { id: "coop-night", label: "Кооп-вечер", src: "/demo/covers/coop-night.svg" },
  { id: "community-night", label: "Вечер сообщества", src: "/demo/covers/community-night.svg" },
  { id: "art-battle", label: "Арт-баттл", src: "/demo/covers/art-battle.svg" },
  { id: "quiz-night", label: "Квиз-вечер", src: "/demo/covers/quiz-night.svg" },
] as const;

export const COVER_SRC_SET: ReadonlySet<string> = new Set(COVERS.map((cover) => cover.src));

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Владелец",
  ADMIN: "Администратор",
  MEMBER: "Участник",
};

export const STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Черновик",
  PUBLISHED: "Опубликован",
  COMPLETED: "Завершён",
  CANCELLED: "Отменён",
  ARCHIVED: "В архиве",
};

export const MODERATION_LABELS: Record<ModerationState, string> = {
  NONE: "",
  PENDING: "На модерации",
  APPROVED: "Одобрен",
  REJECTED: "Отклонён",
};

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  SHORT_TEXT: "Короткий текст",
  LONG_TEXT: "Длинный текст",
  NUMBER: "Число",
  SELECT: "Выпадающий список",
  RADIO: "Один вариант",
  CHECKBOXES: "Несколько вариантов",
  YES_NO: "Да / нет",
  DISCORD_AUTOFILL: "Discord-профиль",
};

export const FIELD_TYPES: FieldType[] = [
  "SHORT_TEXT",
  "LONG_TEXT",
  "NUMBER",
  "SELECT",
  "RADIO",
  "CHECKBOXES",
  "YES_NO",
  "DISCORD_AUTOFILL",
];

export const CHOICE_FIELD_TYPES: FieldType[] = ["SELECT", "RADIO", "CHECKBOXES"];

export const REACTIONS: ReactionTypeMap = {
  like: { emoji: "👍", label: "Нравится" },
  fire: { emoji: "🔥", label: "Огонь" },
  celebrate: { emoji: "🎉", label: "Праздник" },
  heart: { emoji: "❤️", label: "Сердце" },
  eyes: { emoji: "👀", label: "Смотрю" },
};

export const REACTION_TYPES: ReactionType[] = ["like", "fire", "celebrate", "heart", "eyes"];

export const TIMEZONES = [
  "Europe/Kaliningrad",
  "Europe/Moscow",
  "Europe/Samara",
  "Asia/Yekaterinburg",
  "Asia/Omsk",
  "Asia/Novosibirsk",
  "Asia/Krasnoyarsk",
  "Asia/Irkutsk",
  "Asia/Yakutsk",
  "Asia/Vladivostok",
  "Asia/Magadan",
  "Asia/Kamchatka",
  "UTC",
];

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  EVENT_CREATED: "Ивент создан",
  EVENT_UPDATED: "Ивент изменён",
  EVENT_SUBMITTED: "Ивент отправлен на модерацию",
  EVENT_PUBLISHED: "Ивент опубликован",
  EVENT_APPROVED: "Ивент одобрен",
  EVENT_REJECTED: "Ивент отклонён",
  EVENT_COMPLETED: "Ивент завершён",
  EVENT_CANCELLED: "Ивент отменён",
  EVENT_ARCHIVED: "Ивент архивирован",
  REGISTRATION_CREATED: "Новая регистрация",
  REGISTRATION_UPDATED: "Заявка изменена",
  COMMENT_CREATED: "Комментарий добавлен",
  COMMENT_EDITED: "Комментарий изменён",
  COMMENT_DELETED: "Комментарий удалён",
  REACTION_ADDED: "Реакция добавлена",
  REACTION_CHANGED: "Реакция изменена",
  REACTION_REMOVED: "Реакция удалена",
  USER_ROLE_CHANGED: "Роль пользователя изменена",
  USER_PROFILE_UPDATED: "Профиль обновлён",
  USER_NOTIFICATIONS_UPDATED: "Настройки уведомлений изменены",
  CATEGORY_CREATED: "Категория создана",
  CATEGORY_UPDATED: "Категория изменена",
  SETTINGS_UPDATED: "Настройки платформы изменены",
  AUTH_ACCESS_DENIED: "Вход отклонён",
  AUTH_LOGIN: "Вход выполнен",
};
