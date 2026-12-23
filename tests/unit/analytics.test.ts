import { describe, expect, it } from "vitest";
import { createSeedState } from "@/demo/seed";
import {
  formatDayMonth,
  getEventEngagement,
  getReactionBreakdown,
  getStatusBreakdown,
  getWeeklyActivity,
  startOfWeek,
} from "@/shared/analytics";
import {
  getNearestUpcomingEvent,
  getTotalEventsMetric,
  getUpcomingPublishedEvents,
} from "@/shared/selectors";
import type { DemoState } from "@/demo/types";

const NOW = new Date(2026, 11, 24, 12, 0, 0); // четверг, 24 декабря 2026

describe("недельная активность", () => {
  it("startOfWeek возвращает понедельник 00:00", () => {
    const monday = startOfWeek(NOW);
    expect(monday.getDay()).toBe(1);
    expect(monday.getHours()).toBe(0);
    expect(monday.getMinutes()).toBe(0);
    expect(monday.getDate()).toBe(21);
    expect(monday.getMonth()).toBe(11);

    const sunday = startOfWeek(new Date(2026, 11, 27, 23, 59, 59));
    expect(sunday.getDate()).toBe(21);
    const nextMonday = startOfWeek(new Date(2026, 11, 28, 0, 0, 0));
    expect(nextMonday.getDate()).toBe(28);
  });

  it("возвращает 8 недель от старейшей к текущей", () => {
    const points = getWeeklyActivity(createSeedState(NOW), NOW);
    expect(points).toHaveLength(8);
    expect(points[0].weekStart).toBe("2026-11-02");
    expect(points[0].weekEnd).toBe("2026-11-08");
    expect(points[7].weekStart).toBe("2026-12-21");
    expect(points[7].weekEnd).toBe("2026-12-27");
    expect(points[6].weekStart).toBe("2026-12-14");
    expect(points.every((point) => point.total === point.registrations + point.comments + point.reactions)).toBe(true);
  });

  it("сумма по неделям равна активности, попавшей в окно 8 недель", () => {
    const state = createSeedState(NOW);
    const points = getWeeklyActivity(state, NOW);
    const sums = points.reduce(
      (acc, point) => ({
        registrations: acc.registrations + point.registrations,
        comments: acc.comments + point.comments,
        reactions: acc.reactions + point.reactions,
        total: acc.total + point.total,
      }),
      { registrations: 0, comments: 0, reactions: 0, total: 0 },
    );
    const windowStart = new Date(2026, 10, 2, 0, 0, 0, 0).getTime();
    const windowEnd = new Date(2026, 11, 28, 0, 0, 0, 0).getTime();
    const inWindow = (iso: string) => {
      const time = new Date(iso).getTime();
      return time >= windowStart && time < windowEnd;
    };
    const expectedRegistrations = state.registrations.filter((item) => inWindow(item.createdAt)).length;
    const expectedComments = state.comments.filter((item) => inWindow(item.createdAt)).length;
    const expectedReactions = state.reactions.filter((item) => inWindow(item.createdAt)).length;
    expect(sums.registrations).toBe(expectedRegistrations);
    expect(sums.comments).toBe(expectedComments);
    expect(sums.reactions).toBe(expectedReactions);
    expect(sums.total).toBe(expectedRegistrations + expectedComments + expectedReactions);
    // Активность старше 8 недель в окно не попадает.
    expect(sums.total).toBeLessThan(state.registrations.length + state.comments.length + state.reactions.length);
    // В текущей неделе (21–27 дек) есть активность из сида.
    expect(points[7].total).toBeGreaterThan(0);
  });

  it("корректно раскладывает активность по границам недель и отбрасывает старую/будущую", () => {
    const base = createSeedState(NOW);
    const localIso = (y: number, m: number, d: number, h = 0, min = 0) =>
      new Date(y, m - 1, d, h, min, 0, 0).toISOString();

    const state: DemoState = {
      ...base,
      registrations: [
        { id: "r-a", eventId: "ev-quiz", userId: "u-igor", answers: {}, createdAt: localIso(2026, 11, 2, 0, 0), updatedAt: localIso(2026, 11, 2, 0, 0) },
        { id: "r-b", eventId: "ev-quiz", userId: "u-kirill", answers: {}, createdAt: localIso(2026, 12, 21, 0, 0), updatedAt: localIso(2026, 12, 21, 0, 0) },
        { id: "r-old", eventId: "ev-quiz", userId: "u-dasha", answers: {}, createdAt: localIso(2026, 11, 1, 23, 59), updatedAt: localIso(2026, 11, 1, 23, 59) },
        { id: "r-future", eventId: "ev-quiz", userId: "u-sonya", answers: {}, createdAt: localIso(2026, 12, 28, 0, 0), updatedAt: localIso(2026, 12, 28, 0, 0) },
      ],
      comments: [
        { id: "c-a", eventId: "ev-quiz", authorId: "u-dasha", body: "Граница", createdAt: localIso(2026, 12, 20, 23, 59), updatedAt: localIso(2026, 12, 20, 23, 59), editedAt: null },
        { id: "c-b", eventId: "ev-quiz", authorId: "u-dasha", body: "Текущая", createdAt: localIso(2026, 12, 24, 11, 0), updatedAt: localIso(2026, 12, 24, 11, 0), editedAt: null },
      ],
      reactions: [
        { eventId: "ev-quiz", userId: "u-dasha", type: "like", createdAt: localIso(2026, 12, 16, 12, 0) },
      ],
    };

    const points = getWeeklyActivity(state, NOW);
    const byStart = new Map(points.map((point) => [point.weekStart, point]));
    expect(byStart.get("2026-11-02")).toMatchObject({ registrations: 1, comments: 0, reactions: 0, total: 1 });
    expect(byStart.get("2026-12-14")).toMatchObject({ registrations: 0, comments: 1, reactions: 1, total: 2 });
    expect(byStart.get("2026-12-21")).toMatchObject({ registrations: 1, comments: 1, reactions: 0, total: 2 });
    const total = points.reduce((sum, point) => sum + point.total, 0);
    expect(total).toBe(5);
  });

  it("formatDayMonth форматирует дату без ведущих нулей", () => {
    expect(formatDayMonth(new Date(2026, 10, 2))).toBe("2 ноя");
    expect(formatDayMonth(new Date(2026, 11, 21))).toBe("21 дек");
  });
});

describe("разбивка по статусам", () => {
  it("считает количество и долю по каждому статусу в фиксированном порядке", () => {
    const state = createSeedState(NOW);
    const breakdown = getStatusBreakdown(state.events);
    expect(breakdown.map((item) => item.status)).toEqual(["PUBLISHED", "DRAFT", "COMPLETED", "CANCELLED", "ARCHIVED"]);
    expect(breakdown.map((item) => item.count)).toEqual([5, 2, 2, 1, 1]);
    expect(breakdown.reduce((sum, item) => sum + item.count, 0)).toBe(11);
    expect(breakdown[0].share).toBeCloseTo(5 / 11, 5);
    expect(breakdown[3].share).toBeCloseTo(1 / 11, 5);
    expect(breakdown.map((item) => item.label)).toEqual([
      "Опубликован",
      "Черновик",
      "Завершён",
      "Отменён",
      "В архиве",
    ]);
  });

  it("пустой список даёт нулевые доли без деления на ноль", () => {
    const breakdown = getStatusBreakdown([]);
    expect(breakdown.every((item) => item.count === 0 && item.share === 0)).toBe(true);
  });
});

describe("вовлечённость и реакции", () => {
  it("getEventEngagement суммирует заявки, комментарии и реакции", () => {
    const state = createSeedState(NOW);
    const engagement = getEventEngagement(state);
    expect(engagement.get("ev-coop")).toEqual({
      eventId: "ev-coop",
      registrations: 6,
      comments: 2,
      reactions: 6,
      total: 14,
    });
    expect(engagement.get("ev-valorant")).toEqual({
      eventId: "ev-valorant",
      registrations: 4,
      comments: 3,
      reactions: 5,
      total: 12,
    });
    expect(engagement.get("ev-chess")).toBeUndefined();
  });

  it("getReactionBreakdown возвращает все типы реакций в фиксированном порядке", () => {
    const state = createSeedState(NOW);
    const breakdown = getReactionBreakdown(state);
    expect(breakdown).toEqual([
      { type: "like", count: 9 },
      { type: "fire", count: 9 },
      { type: "celebrate", count: 4 },
      { type: "heart", count: 4 },
      { type: "eyes", count: 1 },
    ]);
    expect(breakdown.reduce((sum, item) => sum + item.count, 0)).toBe(state.reactions.length);
  });
});

describe("метрики и ближайшие ивенты", () => {
  it("общее число ивентов исключает черновики и архив", () => {
    const state = createSeedState(NOW);
    expect(getTotalEventsMetric(state)).toBe(8);
  });

  it("ближайшие опубликованные ивенты отсортированы по дате; без даты не попадают", () => {
    const state = createSeedState(NOW);
    const upcoming = getUpcomingPublishedEvents(state, NOW);
    expect(upcoming.map((event) => event.id)).toEqual(["ev-coop", "ev-meetup", "ev-valorant", "ev-quiz"]);
    expect(getNearestUpcomingEvent(state, NOW)?.id).toBe("ev-coop");
    expect(upcoming.every((event) => event.status === "PUBLISHED" && event.date !== null)).toBe(true);
  });

  it("getNearestUpcomingEvent возвращает null, если опубликованных ивентов впереди нет", () => {
    const state = createSeedState(NOW);
    const future = new Date(NOW.getTime() + 365 * 86_400_000);
    expect(getNearestUpcomingEvent(state, future)).toBeNull();
    expect(getUpcomingPublishedEvents(state, future)).toEqual([]);
  });
});
