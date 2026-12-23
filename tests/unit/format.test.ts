import { describe, expect, it } from "vitest";
import {
  addDays,
  formatAnswer,
  formatCountdown,
  formatEventDate,
  formatEventDateShort,
  formatWeekday,
  getInitials,
  parseDateOnly,
  pluralize,
  slugifyFilename,
  toDateOnly,
  truncate,
} from "@/shared/format";
import type { RegistrationField } from "@/demo/types";

describe("даты ивентов", () => {
  it("parseDateOnly/toDateOnly/addDays согласованы", () => {
    const base = new Date(2026, 11, 24, 15, 30, 0);
    expect(toDateOnly(base)).toBe("2026-12-24");
    expect(toDateOnly(addDays(base, 8))).toBe("2027-01-01");
    expect(toDateOnly(addDays(base, -12))).toBe("2026-12-12");
    const parsed = parseDateOnly("2026-12-24");
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(24);
    expect(parsed.getHours()).toBe(12);
  });

  it("formatEventDate и formatEventDateShort", () => {
    expect(formatEventDate("2027-01-08", "19:00")).toBe("8 января 2027, 19:00");
    expect(formatEventDate("2027-01-08")).toBe("8 января 2027");
    expect(formatEventDate(null)).toBe("Дата не указана");
    expect(formatEventDateShort("2027-01-08", "19:00")).toBe("08.01.2027 · 19:00");
    expect(formatEventDateShort("2027-01-08")).toBe("08.01.2027");
    expect(formatEventDateShort(null)).toBe("Без даты");
  });

  it("formatWeekday возвращает сокращённый день недели", () => {
    expect(formatWeekday("2026-12-24")).toBe("чт");
    expect(formatWeekday("2026-12-21")).toBe("пн");
    expect(formatWeekday(null)).toBe("");
  });

  it("formatCountdown", () => {
    const now = new Date(2026, 11, 24, 12, 0, 0);
    expect(formatCountdown(null, now)).toBe("Без даты");
    expect(formatCountdown("2026-12-24", now)).toBe("Сегодня");
    expect(formatCountdown("2026-12-25", now)).toBe("Завтра");
    expect(formatCountdown("2026-12-27", now)).toBe("Через 3 дня");
    expect(formatCountdown("2027-01-03", now)).toBe("Через 10 дней");
    expect(formatCountdown("2026-12-23", now)).toBe("Вчера");
    expect(formatCountdown("2026-12-22", now)).toBe("2 дня назад");
    expect(formatCountdown("2026-12-01", now)).toBe("23 дней назад");
  });
});

describe("текстовые утилиты", () => {
  it("pluralize по русским правилам", () => {
    expect(pluralize(1, "день", "дня", "дней")).toBe("день");
    expect(pluralize(2, "день", "дня", "дней")).toBe("дня");
    expect(pluralize(4, "день", "дня", "дней")).toBe("дня");
    expect(pluralize(5, "день", "дня", "дней")).toBe("дней");
    expect(pluralize(11, "день", "дня", "дней")).toBe("дней");
    expect(pluralize(12, "день", "дня", "дней")).toBe("дней");
    expect(pluralize(21, "день", "дня", "дней")).toBe("день");
    expect(pluralize(22, "день", "дня", "дней")).toBe("дня");
    expect(pluralize(0, "день", "дня", "дней")).toBe("дней");
    expect(pluralize(111, "день", "дня", "дней")).toBe("дней");
  });

  it("truncate обрезает и добавляет многоточие", () => {
    expect(truncate("коротко", 10)).toBe("коротко");
    expect(truncate("ровно10сим", 10)).toBe("ровно10сим");
    expect(truncate("0123456789abcdef", 10)).toBe("012345678…");
  });

  it("slugifyFilename транслитерирует и чистит имя", () => {
    expect(slugifyFilename("Кооп-вечер: Lethal Company")).toBe("koop-vecher-lethal-company");
    expect(slugifyFilename("   ")).toBe("event");
    expect(slugifyFilename("Зимний турнир 2026!")).toBe("zimniy-turnir-2026");
  });

  it("getInitials", () => {
    expect(getInitials("Никита")).toBe("НИ");
    expect(getInitials("Артём Власов")).toBe("АВ");
    expect(getInitials("  ")).toBe("?");
  });

  it("formatAnswer форматирует разные типы полей", () => {
    const yesNo: RegistrationField = { id: "y", label: "Да?", type: "YES_NO", required: true };
    const multi: RegistrationField = { id: "m", label: "Игры", type: "CHECKBOXES", required: false, options: ["A", "B"] };
    const text: RegistrationField = { id: "t", label: "Текст", type: "SHORT_TEXT", required: false };
    const num: RegistrationField = { id: "n", label: "Число", type: "NUMBER", required: false };
    expect(formatAnswer(yesNo, true)).toBe("Да");
    expect(formatAnswer(yesNo, false)).toBe("Нет");
    expect(formatAnswer(yesNo, null)).toBe("—");
    expect(formatAnswer(multi, ["A", "B"])).toBe("A, B");
    expect(formatAnswer(multi, [])).toBe("—");
    expect(formatAnswer(text, "Привет")).toBe("Привет");
    expect(formatAnswer(text, "")).toBe("—");
    expect(formatAnswer(num, 0)).toBe("0");
    expect(formatAnswer(num, undefined)).toBe("—");
  });
});
