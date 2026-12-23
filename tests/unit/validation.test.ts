import { describe, expect, it } from "vitest";
import { createSeedState } from "@/demo/seed";
import type {
  CategoryInput,
  EventInput,
  PlatformSettings,
  RegistrationAnswers,
  RegistrationField,
} from "@/demo/types";
import {
  getFieldDisplayValue,
  isRegistrationFull,
  isValidDateString,
  validateCategoryInput,
  validateEventInput,
  validateRegistrationAnswers,
  validateSettingsPatch,
} from "@/demo/validation";

const NOW = new Date(2026, 11, 24, 12, 0, 0);
const state = createSeedState(NOW);

function baseEvent(overrides: Partial<EventInput> = {}): EventInput {
  return {
    title: "Тестовый ивент",
    description: "Описание тестового ивента.",
    categoryId: "cat-tournaments",
    image: null,
    date: "2027-01-10",
    time: "19:00",
    registrationEnabled: true,
    registrationLimit: 10,
    registrationFields: [],
    ...overrides,
  };
}

describe("validateEventInput", () => {
  it("принимает корректный ивент и нормализует пробелы", () => {
    const result = validateEventInput(
      baseEvent({ title: "  Турнир  ", description: "  Описание  ", image: "/demo/covers/winter-cup.svg" }),
      state.categories,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.title).toBe("Турнир");
    expect(result.value.description).toBe("Описание");
    expect(result.value.image).toBe("/demo/covers/winter-cup.svg");
    expect(result.value.date).toBe("2027-01-10");
    expect(result.value.time).toBe("19:00");
  });

  it("отклоняет пустое/короткое название, пустое описание и неизвестную категорию", () => {
    const result = validateEventInput(
      baseEvent({ title: "A", description: "   ", categoryId: "cat-missing" }),
      state.categories,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.title).toBeTruthy();
    expect(result.errors.description).toBeTruthy();
    expect(result.errors.categoryId).toBeTruthy();
  });

  it("проверяет длину названия и описания", () => {
    const result = validateEventInput(
      baseEvent({ title: "x".repeat(121), description: "y".repeat(5001) }),
      state.categories,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.title).toMatch(/120/);
    expect(result.errors.description).toMatch(/5000/);
  });

  it("отклоняет обложку вне whitelist", () => {
    const result = validateEventInput(baseEvent({ image: "https://evil.example/cover.png" }), state.categories);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.image).toBeTruthy();
  });

  it("проверяет дату и время", () => {
    expect(isValidDateString("2026-02-28")).toBe(true);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("2026-13-01")).toBe(false);
    expect(isValidDateString("01-01-2026")).toBe(false);

    const bad = validateEventInput(baseEvent({ date: "2026-02-30", time: "25:99" }), state.categories);
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.date).toBeTruthy();
      expect(bad.errors.time).toBeTruthy();
    }

    const timeOnly = validateEventInput(baseEvent({ date: null, time: "19:00" }), state.categories);
    expect(timeOnly.ok).toBe(false);
    if (!timeOnly.ok) expect(timeOnly.errors.time).toMatch(/Без даты/);
  });

  it("без даты время сбрасывается в null", () => {
    const result = validateEventInput(baseEvent({ date: null, time: null }), state.categories);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.date).toBeNull();
      expect(result.value.time).toBeNull();
    }
  });

  it("проверяет лимит регистрации", () => {
    for (const limit of [0, 10001, 2.5]) {
      const result = validateEventInput(baseEvent({ registrationLimit: limit }), state.categories);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.registrationLimit).toBeTruthy();
    }
    const noLimit = validateEventInput(baseEvent({ registrationLimit: null }), state.categories);
    expect(noLimit.ok).toBe(true);
    if (noLimit.ok) expect(noLimit.value.registrationLimit).toBeNull();
  });

  it("при выключенной регистрации игнорирует лимит и поля", () => {
    const result = validateEventInput(
      baseEvent({
        registrationEnabled: false,
        registrationLimit: 0,
        registrationFields: [{ id: "f1", label: "Поле", type: "SELECT", required: true, options: [] }],
      }),
      state.categories,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.registrationEnabled).toBe(false);
    expect(result.value.registrationLimit).toBeNull();
    expect(result.value.registrationFields).toEqual([]);
  });

  it("валидирует поля формы регистрации", () => {
    const fields: RegistrationField[] = [
      { id: "f-short", label: "Ник", type: "SHORT_TEXT", required: true },
      { id: "f-select", label: "Ранг", type: "SELECT", required: true, options: [" Gold ", "gold", "", "Silver"] },
      { id: "f-autofill", label: "Discord", type: "DISCORD_AUTOFILL", required: true, autofill: "username" },
    ];
    const result = validateEventInput(baseEvent({ registrationFields: fields }), state.categories);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.registrationFields[1].options).toEqual(["Gold", "Silver"]);
    expect(result.value.registrationFields[2].autofill).toBe("username");
    expect(result.value.registrationFields[0].options).toBeUndefined();
  });

  it("сообщает об ошибках полей: пустое название, дубли, мало вариантов, слишком много полей", () => {
    const fields: RegistrationField[] = [
      { id: "f1", label: "  ", type: "SHORT_TEXT", required: false },
      { id: "f2", label: "Ник", type: "SHORT_TEXT", required: true },
      { id: "f3", label: "ник", type: "SHORT_TEXT", required: false },
      { id: "f4", label: "Выбор", type: "RADIO", required: true, options: ["Один"] },
    ];
    const result = validateEventInput(baseEvent({ registrationFields: fields }), state.categories);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors["fields.0.label"]).toBeTruthy();
    expect(result.errors["fields.2.label"]).toMatch(/уже используется/);
    expect(result.errors["fields.3.options"]).toMatch(/минимум два/);
  });

  it("отклоняет больше 20 полей и дублирующиеся id", () => {
    const many: RegistrationField[] = Array.from({ length: 21 }, (_, index) => ({
      id: `f-${index}`,
      label: `Поле ${index}`,
      type: "SHORT_TEXT",
      required: false,
    }));
    const tooMany = validateEventInput(baseEvent({ registrationFields: many }), state.categories);
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.errors.registrationFields).toBeTruthy();

    const dupIds = validateEventInput(
      baseEvent({
        registrationFields: [
          { id: "same", label: "Первое", type: "SHORT_TEXT", required: false },
          { id: "same", label: "Второе", type: "SHORT_TEXT", required: false },
        ],
      }),
      state.categories,
    );
    expect(dupIds.ok).toBe(false);
    if (!dupIds.ok) expect(dupIds.errors["fields.1.id"]).toBeTruthy();
  });
});

describe("validateRegistrationAnswers", () => {
  const member = state.users.find((user) => user.id === "u-member")!;
  const fields: RegistrationField[] = [
    { id: "f-nick", label: "Как к вам обращаться?", type: "DISCORD_AUTOFILL", required: true, autofill: "displayName" },
    { id: "f-about", label: "О себе", type: "LONG_TEXT", required: true },
    { id: "f-age", label: "Возраст", type: "NUMBER", required: true },
    { id: "f-rank", label: "Ранг", type: "SELECT", required: true, options: ["Gold", "Diamond"] },
    { id: "f-role", label: "Роль", type: "RADIO", required: false, options: ["Капитан", "Игрок"] },
    { id: "f-games", label: "Игры", type: "CHECKBOXES", required: true, options: ["CS2", "Dota", "Valorant"] },
    { id: "f-ready", label: "Готовы?", type: "YES_NO", required: true },
  ];

  function answers(overrides: Partial<RegistrationAnswers> = {}): RegistrationAnswers {
    return {
      "f-nick": "Подмена",
      "f-about": "  Люблю турниры  ",
      "f-age": 21,
      "f-rank": "Gold",
      "f-role": null,
      "f-games": ["CS2", "Valorant", "CS2"],
      "f-ready": true,
      ...overrides,
    };
  }

  it("принимает корректные ответы, подставляет Discord-профиль и чистит дубли", () => {
    const result = validateRegistrationAnswers(fields, member, answers());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value["f-nick"]).toBe("Никита");
    expect(result.value["f-about"]).toBe("Люблю турниры");
    expect(result.value["f-age"]).toBe(21);
    expect(result.value["f-games"]).toEqual(["CS2", "Valorant"]);
    expect(result.value["f-role"]).toBeNull();
  });

  it("сообщает об обязательных и некорректных значениях", () => {
    const result = validateRegistrationAnswers(
      fields,
      member,
      answers({
        "f-about": "   ",
        "f-age": "abc",
        "f-rank": "Silver",
        "f-games": ["Minecraft"],
        "f-ready": null,
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors["f-about"]).toBe("Обязательное поле.");
    expect(result.errors["f-age"]).toBe("Введите число.");
    expect(result.errors["f-rank"]).toBe("Выберите вариант из списка.");
    expect(result.errors["f-games"]).toBe("Недопустимый вариант ответа.");
    expect(result.errors["f-ready"]).toBe("Выберите «Да» или «Нет».");
    expect(result.errors["f-role"]).toBeUndefined();
  });

  it("число из строки с запятой и пустые необязательные поля", () => {
    const numeric = validateRegistrationAnswers(
      [
        { id: "n", label: "Число", type: "NUMBER", required: true },
        { id: "opt", label: "Необязательное", type: "SHORT_TEXT", required: false },
      ],
      member,
      { n: "3,5", opt: "" },
    );
    expect(numeric.ok).toBe(true);
    if (numeric.ok) {
      expect(numeric.value.n).toBe(3.5);
      expect(numeric.value.opt).toBeNull();
    }
  });

  it("проверяет максимальную длину текста", () => {
    const result = validateRegistrationAnswers(
      [{ id: "s", label: "Короткое", type: "SHORT_TEXT", required: false }],
      member,
      { s: "x".repeat(201) },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.s).toMatch(/200/);
  });
});

describe("validateCategoryInput", () => {
  function input(overrides: Partial<CategoryInput> = {}): CategoryInput {
    return {
      id: null,
      name: "Новая категория",
      description: "Описание",
      memberCanCreate: true,
      memberCanPublish: true,
      moderationRequired: false,
      ...overrides,
    };
  }

  it("нормализует memberCanPublish: нельзя публиковать при модерации или запрете создания", () => {
    const moderated = validateCategoryInput(input({ moderationRequired: true, memberCanPublish: true }), state.categories, null);
    expect(moderated.ok).toBe(true);
    if (moderated.ok) expect(moderated.value.memberCanPublish).toBe(false);

    const locked = validateCategoryInput(input({ memberCanCreate: false, memberCanPublish: true }), state.categories, null);
    expect(locked.ok).toBe(true);
    if (locked.ok) {
      expect(locked.value.memberCanPublish).toBe(false);
      expect(locked.value.memberCanCreate).toBe(false);
    }

    const direct = validateCategoryInput(input(), state.categories, null);
    expect(direct.ok).toBe(true);
    if (direct.ok) expect(direct.value.memberCanPublish).toBe(true);
  });

  it("проверяет название, дубли (без учёта регистра) и длину описания", () => {
    expect(validateCategoryInput(input({ name: "A" }), state.categories, null).ok).toBe(false);
    const dup = validateCategoryInput(input({ name: "турниры" }), state.categories, null);
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.errors.name).toMatch(/уже существует/);
    // Редактирование самой категории с тем же названием разрешено.
    expect(validateCategoryInput(input({ id: "cat-tournaments", name: "Турниры" }), state.categories, "cat-tournaments").ok).toBe(true);
    const longDesc = validateCategoryInput(input({ description: "x".repeat(161) }), state.categories, null);
    expect(longDesc.ok).toBe(false);
    if (!longDesc.ok) expect(longDesc.errors.description).toBeTruthy();
  });

  it("обрезает пробелы и сохраняет id при редактировании", () => {
    const result = validateCategoryInput(
      input({ id: "cat-quiz", name: "  Квизы  ", description: "  Описание  " }),
      state.categories,
      "cat-quiz",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe("cat-quiz");
      expect(result.value.name).toBe("Квизы");
      expect(result.value.description).toBe("Описание");
    }
  });
});

describe("validateSettingsPatch", () => {
  const current: PlatformSettings = state.settings;

  it("принимает корректный патч и нормализует значения", () => {
    const result = validateSettingsPatch(current, {
      communityName: "  2DIV Club  ",
      timezone: "Asia/Yekaterinburg",
      discordGuildId: " 12345678901234567 ",
      discordAllowedRoles: [{ id: " 22345678901234567 ", label: "  Роль  " }, { id: "32345678901234567", label: "" }],
      discordBackgroundCheckEnabled: false,
      discordCheckIntervalMinutes: 15,
      discordMaxRetries: 0,
      discordRetryDelayMs: 60000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.communityName).toBe("2DIV Club");
    expect(result.value.discordGuildId).toBe("12345678901234567");
    expect(result.value.discordAllowedRoles).toEqual([
      { id: "22345678901234567", label: "Роль" },
      { id: "32345678901234567", label: "" },
    ]);
    expect(result.value.discordBackgroundCheckEnabled).toBe(false);
  });

  it("пустой guild ID допустим", () => {
    const result = validateSettingsPatch(current, { discordGuildId: "" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.discordGuildId).toBe("");
  });

  it("собирает ошибки по полям", () => {
    const result = validateSettingsPatch(current, {
      communityName: "A",
      timezone: "Mars/Olympus",
      discordGuildId: "12345",
      discordAllowedRoles: [{ id: "123", label: "Роль" }],
      discordCheckIntervalMinutes: 0,
      discordMaxRetries: 11,
      discordRetryDelayMs: 50,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.communityName).toBeTruthy();
    expect(result.errors.timezone).toBeTruthy();
    expect(result.errors.discordGuildId).toBeTruthy();
    expect(result.errors.discordAllowedRoles).toBeTruthy();
    expect(result.errors.discordCheckIntervalMinutes).toBeTruthy();
    expect(result.errors.discordMaxRetries).toBeTruthy();
    expect(result.errors.discordRetryDelayMs).toBeTruthy();
  });

  it("ловит дубли ID ролей и слишком длинную подпись", () => {
    const dup = validateSettingsPatch(current, {
      discordAllowedRoles: [
        { id: "102938475610293850", label: "Первая" },
        { id: "102938475610293850", label: "Вторая" },
      ],
    });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.errors.discordAllowedRoles).toMatch(/повторяться/);

    const longLabel = validateSettingsPatch(current, {
      discordAllowedRoles: [{ id: "102938475610293850", label: "x".repeat(41) }],
    });
    expect(longLabel.ok).toBe(false);
    if (!longLabel.ok) expect(longLabel.errors.discordAllowedRoles).toMatch(/40/);
  });

  it("не мутирует текущие настройки", () => {
    const snapshot = JSON.stringify(current);
    validateSettingsPatch(current, { communityName: "Другое" });
    expect(JSON.stringify(current)).toBe(snapshot);
  });
});

describe("вспомогательные функции", () => {
  it("getFieldDisplayValue форматирует значения", () => {
    const yesNo: RegistrationField = { id: "y", label: "Да/нет", type: "YES_NO", required: false };
    const multi: RegistrationField = { id: "m", label: "Несколько", type: "CHECKBOXES", required: false, options: ["A", "B"] };
    const text: RegistrationField = { id: "t", label: "Текст", type: "SHORT_TEXT", required: false };
    expect(getFieldDisplayValue(yesNo, true)).toBe("Да");
    expect(getFieldDisplayValue(yesNo, false)).toBe("Нет");
    expect(getFieldDisplayValue(yesNo, null)).toBe("—");
    expect(getFieldDisplayValue(multi, ["A", "B"])).toBe("A, B");
    expect(getFieldDisplayValue(multi, [])).toBe("—");
    expect(getFieldDisplayValue(text, "Привет")).toBe("Привет");
  });

  it("isRegistrationFull учитывает лимит", () => {
    const coop = state.events.find((event) => event.id === "ev-coop")!;
    const quiz = state.events.find((event) => event.id === "ev-quiz")!;
    expect(isRegistrationFull(coop, 6)).toBe(true);
    expect(isRegistrationFull(coop, 5)).toBe(false);
    expect(isRegistrationFull(quiz, 1000)).toBe(false);
  });
});
