import type { DemoEvent, RegistrationField, AnswerValue } from "@/demo/types";

const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const WEEKDAYS_SHORT = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

export function parseDateOnly(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function toDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatEventDate(date: string | null, time?: string | null): string {
  if (!date) return "Дата не указана";
  const parsed = parseDateOnly(date);
  const base = `${parsed.getDate()} ${MONTHS_GENITIVE[parsed.getMonth()]} ${parsed.getFullYear()}`;
  return time ? `${base}, ${time}` : base;
}

export function formatEventDateShort(date: string | null, time?: string | null): string {
  if (!date) return "Без даты";
  const parsed = parseDateOnly(date);
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  return time ? `${day}.${month}.${parsed.getFullYear()} · ${time}` : `${day}.${month}.${parsed.getFullYear()}`;
}

export function formatWeekday(date: string | null): string {
  if (!date) return "";
  return WEEKDAYS_SHORT[parseDateOnly(date).getDay()];
}

export function eventSortTime(event: Pick<DemoEvent, "date" | "time">): number | null {
  if (!event.date) return null;
  const [y, m, d] = event.date.split("-").map(Number);
  if (event.time) {
    const [hh, mm] = event.time.split(":").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0).getTime();
  }
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59).getTime();
}

export function formatTimestamp(iso: string, withTime = true): string {
  const d = new Date(iso);
  const date = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  if (!withTime) return date;
  return `${date} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const diffMs = new Date(iso).getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const rtf = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
  if (abs < 60_000) return "только что";
  if (abs < 3_600_000) return rtf.format(Math.round(diffMs / 60_000), "minute");
  if (abs < 86_400_000) return rtf.format(Math.round(diffMs / 3_600_000), "hour");
  if (abs < 2_592_000_000) return rtf.format(Math.round(diffMs / 86_400_000), "day");
  return formatTimestamp(iso, false);
}

export function daysUntil(date: string | null, now: Date = new Date()): number | null {
  if (!date) return null;
  const target = parseDateOnly(date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function formatCountdown(date: string | null, now: Date = new Date()): string {
  const days = daysUntil(date, now);
  if (days === null) return "Без даты";
  if (days === 0) return "Сегодня";
  if (days === 1) return "Завтра";
  if (days > 1 && days < 5) return `Через ${days} дня`;
  if (days >= 5) return `Через ${days} дней`;
  if (days === -1) return "Вчера";
  if (days > -5) return `${Math.abs(days)} дня назад`;
  return `${Math.abs(days)} дней назад`;
}

export function pluralize(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function truncate(text: string, max = 80): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function slugifyFilename(text: string): string {
  const map: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
    й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
    у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "",
    э: "e", ю: "yu", я: "ya",
  };
  return (
    text
      .toLowerCase()
      .split("")
      .map((ch) => map[ch] ?? ch)
      .join("")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "event"
  );
}

export function formatAnswer(
  field: RegistrationField,
  value: AnswerValue | undefined,
): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (field.type) {
    case "YES_NO":
      return value === true ? "Да" : value === false ? "Нет" : "—";
    case "CHECKBOXES":
      return Array.isArray(value) && value.length > 0 ? value.join(", ") : "—";
    case "DISCORD_AUTOFILL":
      return String(value);
    default:
      return String(value);
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
