import { CHOICE_FIELD_TYPES, COVER_SRC_SET, FIELD_TYPES, TIMEZONES } from "@/shared/constants";
import type {
  AnswerValue,
  Category,
  CategoryInput,
  DemoEvent,
  DemoUser,
  EventInput,
  PlatformSettings,
  RegistrationAnswers,
  RegistrationField,
} from "@/demo/types";

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const FIELD_ID_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const SNOWFLAKE_RE = /^\d{17,20}$/;

export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function isChoiceType(type: RegistrationField["type"]): boolean {
  return CHOICE_FIELD_TYPES.includes(type);
}

export function validateEventInput(input: EventInput, categories: Category[]): ValidationResult<EventInput> {
  const errors: Record<string, string> = {};

  const title = (input.title ?? "").trim();
  if (title.length < 2) errors.title = "Название должно содержать минимум 2 символа.";
  else if (title.length > 120) errors.title = "Название не должно превышать 120 символов.";

  const description = (input.description ?? "").trim();
  if (description.length < 1) errors.description = "Добавьте описание ивента.";
  else if (description.length > 5000) errors.description = "Описание не должно превышать 5000 символов.";

  const categoryId = input.categoryId ?? "";
  if (!categories.some((c) => c.id === categoryId)) errors.categoryId = "Выберите категорию.";

  let image: string | null = null;
  if (input.image) {
    if (!COVER_SRC_SET.has(input.image)) errors.image = "Недоступная обложка.";
    else image = input.image;
  }

  let date: string | null = input.date ? input.date : null;
  let time: string | null = input.time ? input.time : null;
  if (date && !isValidDateString(date)) {
    errors.date = "Укажите корректную дату.";
    date = null;
  }
  if (time && !TIME_RE.test(time)) {
    errors.time = "Укажите корректное время.";
    time = null;
  }
  if (time && !date) {
    errors.time = "Без даты время указать нельзя.";
  }

  let registrationLimit: number | null = null;
  let registrationFields: RegistrationField[] = [];

  if (input.registrationEnabled) {
    if (input.registrationLimit !== null && input.registrationLimit !== undefined) {
      const limit = Number(input.registrationLimit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 10000) {
        errors.registrationLimit = "Лимит участников — целое число от 1 до 10 000 или оставьте поле пустым.";
      } else {
        registrationLimit = limit;
      }
    }

    const rawFields = Array.isArray(input.registrationFields) ? input.registrationFields : [];
    if (rawFields.length > 20) errors.registrationFields = "Можно добавить не более 20 полей регистрации.";

    const seenIds = new Set<string>();
    const seenLabels = new Set<string>();
    const normalized: RegistrationField[] = [];

    rawFields.slice(0, 20).forEach((field, index) => {
      const prefix = `fields.${index}`;
      const id = String(field.id ?? "").trim();
      if (!FIELD_ID_RE.test(id)) {
        errors[`${prefix}.id`] = "Некорректный идентификатор поля.";
        return;
      }
      if (seenIds.has(id)) {
        errors[`${prefix}.id`] = "Идентификаторы полей должны быть уникальными.";
        return;
      }
      seenIds.add(id);

      const label = String(field.label ?? "").trim();
      if (!label) {
        errors[`${prefix}.label`] = "У каждого поля должно быть название.";
        return;
      }
      if (label.length > 60) {
        errors[`${prefix}.label`] = "Название поля не должно превышать 60 символов.";
        return;
      }
      if (seenLabels.has(label.toLowerCase())) {
        errors[`${prefix}.label`] = `Название поля «${label}» уже используется.`;
        return;
      }
      seenLabels.add(label.toLowerCase());

      if (!FIELD_TYPES.includes(field.type)) {
        errors[`${prefix}.type`] = "Неизвестный тип поля.";
        return;
      }

      const next: RegistrationField = {
        id,
        label,
        type: field.type,
        required: Boolean(field.required),
      };

      if (isChoiceType(field.type)) {
        const options: string[] = [];
        const seenOptions = new Set<string>();
        for (const rawOption of Array.isArray(field.options) ? field.options : []) {
          const option = String(rawOption ?? "").trim();
          if (!option) continue;
          if (option.length > 60) {
            errors[`${prefix}.options`] = "Вариант ответа не должен превышать 60 символов.";
            return;
          }
          const key = option.toLowerCase();
          if (seenOptions.has(key)) continue;
          seenOptions.add(key);
          options.push(option);
        }
        if (options.length < 2) {
          errors[`${prefix}.options`] = "Для поля выбора нужно минимум два варианта ответа.";
          return;
        }
        if (options.length > 20) {
          errors[`${prefix}.options`] = "Можно добавить не более 20 вариантов ответа.";
          return;
        }
        next.options = options;
      } else if (field.type === "DISCORD_AUTOFILL") {
        next.autofill = field.autofill === "displayName" ? "displayName" : "username";
      }

      normalized.push(next);
    });

    registrationFields = normalized;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      description,
      categoryId,
      image,
      date,
      time: date ? time : null,
      registrationEnabled: Boolean(input.registrationEnabled),
      registrationLimit,
      registrationFields,
    },
  };
}

export function autofillValue(field: RegistrationField, user: DemoUser): string {
  return field.autofill === "displayName" ? user.displayName : `@${user.username}`;
}

export function emptyRegistrationAnswers(fields: RegistrationField[], user: DemoUser): RegistrationAnswers {
  const answers: RegistrationAnswers = {};
  for (const field of fields) {
    if (field.type === "DISCORD_AUTOFILL") answers[field.id] = autofillValue(field, user);
    else if (field.type === "CHECKBOXES") answers[field.id] = [];
    else if (field.type === "YES_NO") answers[field.id] = null;
    else answers[field.id] = "";
  }
  return answers;
}

export function validateRegistrationAnswers(
  fields: RegistrationField[],
  user: DemoUser,
  raw: RegistrationAnswers,
): ValidationResult<RegistrationAnswers> {
  const errors: Record<string, string> = {};
  const result: RegistrationAnswers = {};

  for (const field of fields) {
    const rawValue = raw ? raw[field.id] : undefined;

    if (field.type === "DISCORD_AUTOFILL") {
      result[field.id] = autofillValue(field, user);
      continue;
    }

    if (field.type === "SHORT_TEXT" || field.type === "LONG_TEXT") {
      const value = typeof rawValue === "string" ? rawValue.trim() : "";
      const max = field.type === "SHORT_TEXT" ? 200 : 2000;
      if (field.required && !value) {
        errors[field.id] = "Обязательное поле.";
        continue;
      }
      if (value.length > max) {
        errors[field.id] = `Не более ${max} символов.`;
        continue;
      }
      result[field.id] = value || null;
      continue;
    }

    if (field.type === "NUMBER") {
      if (rawValue === null || rawValue === undefined || rawValue === "") {
        if (field.required) errors[field.id] = "Обязательное поле.";
        else result[field.id] = null;
        continue;
      }
      const value = typeof rawValue === "number" ? rawValue : Number(String(rawValue).replace(",", "."));
      if (!Number.isFinite(value)) {
        errors[field.id] = "Введите число.";
        continue;
      }
      result[field.id] = value;
      continue;
    }

    if (field.type === "SELECT" || field.type === "RADIO") {
      const value = typeof rawValue === "string" ? rawValue : "";
      if (!value) {
        if (field.required) errors[field.id] = "Выберите вариант.";
        else result[field.id] = null;
        continue;
      }
      if (!(field.options ?? []).includes(value)) {
        errors[field.id] = "Выберите вариант из списка.";
        continue;
      }
      result[field.id] = value;
      continue;
    }

    if (field.type === "CHECKBOXES") {
      const options = field.options ?? [];
      const rawList = Array.isArray(rawValue) ? rawValue : [];
      const list: string[] = [];
      let invalid = false;
      for (const item of rawList) {
        if (typeof item !== "string" || !options.includes(item)) {
          invalid = true;
          break;
        }
        if (!list.includes(item)) list.push(item);
      }
      if (invalid) {
        errors[field.id] = "Недопустимый вариант ответа.";
        continue;
      }
      if (field.required && list.length === 0) {
        errors[field.id] = "Отметьте хотя бы один вариант.";
        continue;
      }
      result[field.id] = list;
      continue;
    }

    if (field.type === "YES_NO") {
      const value: boolean | null = rawValue === true ? true : rawValue === false ? false : null;
      if (value === null) {
        if (field.required) errors[field.id] = "Выберите «Да» или «Нет».";
        else result[field.id] = null;
        continue;
      }
      result[field.id] = value;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: result };
}

export function validateCategoryInput(
  input: CategoryInput,
  categories: Category[],
  currentId: string | null,
): ValidationResult<CategoryInput> {
  const errors: Record<string, string> = {};
  const name = (input.name ?? "").trim();
  const description = (input.description ?? "").trim();

  if (name.length < 2) errors.name = "Название категории — минимум 2 символа.";
  else if (name.length > 40) errors.name = "Название категории — не более 40 символов.";
  else if (categories.some((c) => c.id !== currentId && c.name.toLowerCase() === name.toLowerCase())) {
    errors.name = "Категория с таким названием уже существует.";
  }
  if (description.length > 160) errors.description = "Описание — не более 160 символов.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const memberCanCreate = Boolean(input.memberCanCreate);
  const moderationRequired = Boolean(input.moderationRequired);
  const memberCanPublish = memberCanCreate && !moderationRequired && Boolean(input.memberCanPublish);

  return {
    ok: true,
    value: {
      id: currentId,
      name,
      description,
      memberCanCreate,
      memberCanPublish,
      moderationRequired,
    },
  };
}

export function validateSettingsPatch(
  current: PlatformSettings,
  patch: Partial<PlatformSettings>,
): ValidationResult<PlatformSettings> {
  const errors: Record<string, string> = {};
  const merged: PlatformSettings = { ...current, ...patch };

  merged.communityName = String(merged.communityName ?? "").trim();
  if (merged.communityName.length < 2) errors.communityName = "Название сообщества — минимум 2 символа.";
  if (merged.communityName.length > 40) errors.communityName = "Название сообщества — не более 40 символов.";

  if (!TIMEZONES.includes(merged.timezone)) errors.timezone = "Выберите часовой пояс из списка.";

  merged.discordGuildId = String(merged.discordGuildId ?? "").trim();
  if (merged.discordGuildId && !SNOWFLAKE_RE.test(merged.discordGuildId)) {
    errors.discordGuildId = "ID сервера Discord — 17–20 цифр.";
  }

  const roles: PlatformSettings["discordAllowedRoles"] = [];
  const seenRoleIds = new Set<string>();
  for (const rawRule of Array.isArray(merged.discordAllowedRoles) ? merged.discordAllowedRoles : []) {
    const id = String(rawRule.id ?? "").trim();
    const label = String(rawRule.label ?? "").trim();
    if (!SNOWFLAKE_RE.test(id)) {
      errors.discordAllowedRoles = "ID роли Discord должен состоять из 17–20 цифр.";
      break;
    }
    if (seenRoleIds.has(id)) {
      errors.discordAllowedRoles = "ID ролей не должны повторяться.";
      break;
    }
    if (label.length > 40) {
      errors.discordAllowedRoles = "Подпись роли — не более 40 символов.";
      break;
    }
    seenRoleIds.add(id);
    roles.push({ id, label });
  }
  merged.discordAllowedRoles = roles;

  const interval = Number(merged.discordCheckIntervalMinutes);
  if (!Number.isInteger(interval) || interval < 1 || interval > 1440) {
    errors.discordCheckIntervalMinutes = "Интервал проверки — целое число от 1 до 1440 минут.";
  } else {
    merged.discordCheckIntervalMinutes = interval;
  }

  const retries = Number(merged.discordMaxRetries);
  if (!Number.isInteger(retries) || retries < 0 || retries > 10) {
    errors.discordMaxRetries = "Количество повторов — целое число от 0 до 10.";
  } else {
    merged.discordMaxRetries = retries;
  }

  const delay = Number(merged.discordRetryDelayMs);
  if (!Number.isInteger(delay) || delay < 100 || delay > 60000) {
    errors.discordRetryDelayMs = "Задержка между попытками — от 100 до 60 000 мс.";
  } else {
    merged.discordRetryDelayMs = delay;
  }

  merged.discordBackgroundCheckEnabled = Boolean(merged.discordBackgroundCheckEnabled);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: merged };
}

export function getFieldDisplayValue(field: RegistrationField, value: AnswerValue | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "YES_NO") return value === true ? "Да" : "Нет";
  if (field.type === "CHECKBOXES") return Array.isArray(value) && value.length ? value.join(", ") : "—";
  return String(value);
}

export function isRegistrationFull(event: DemoEvent, registrationCount: number): boolean {
  return event.registrationLimit !== null && registrationCount >= event.registrationLimit;
}
