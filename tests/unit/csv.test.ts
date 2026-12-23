import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "@/shared/csv";

describe("escapeCsvCell", () => {
  it("оставляет простые значения как есть", () => {
    expect(escapeCsvCell("Привет")).toBe("Привет");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell(false)).toBe("false");
  });

  it("пустые значения превращает в пустую строку", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell("")).toBe("");
  });

  it("экранирует запятые, кавычки, переводы строк и крайние пробелы", () => {
    expect(escapeCsvCell("Иванов, Иван")).toBe('"Иванов, Иван"');
    expect(escapeCsvCell('Сказал "привет"')).toBe('"Сказал ""привет"""');
    expect(escapeCsvCell("строка 1\nстрока 2")).toBe('"строка 1\nстрока 2"');
    expect(escapeCsvCell("строка 1\r\nстрока 2")).toBe('"строка 1\r\nстрока 2"');
    expect(escapeCsvCell("  пробелы  ")).toBe('"  пробелы  "');
  });

  it("не экранирует обычные значения с пробелами внутри", () => {
    expect(escapeCsvCell("Полярные совы")).toBe("Полярные совы");
  });
});

describe("buildCsv", () => {
  it("собирает строки через CRLF и колонки через запятую", () => {
    const csv = buildCsv([
      ["Участник", "Ответ", "Комментарий"],
      ["Даша", "Да", "Любит, когда \"уютно\""],
      ["Максим", null, 3],
    ]);
    expect(csv).toBe(
      [
        "Участник,Ответ,Комментарий",
        'Даша,Да,"Любит, когда ""уютно"""',
        "Максим,,3",
      ].join("\r\n"),
    );
  });

  it("поддерживает пустой ввод", () => {
    expect(buildCsv([])).toBe("");
  });
});
