import { describe, expect, it } from "vitest";
import { createSeedState } from "@/demo/seed";
import {
  filterAndSortEvents,
  isEventDatePast,
  matchesEventFilters,
  sortEvents,
  type EventFilterState,
} from "@/shared/eventFilters";
import { visibleEventsFor } from "@/demo/permissions";

const NOW = new Date(2026, 11, 24, 12, 0, 0);
const state = createSeedState(NOW);
const member = state.users.find((user) => user.id === "u-member")!;
const memberEvents = visibleEventsFor(state, member);

function filter(overrides: Partial<EventFilterState> = {}): EventFilterState {
  return { query: "", categoryId: "ALL", status: "ALL", scope: "ALL", ...overrides };
}

function ids(events: { id: string }[]): string[] {
  return events.map((event) => event.id);
}

describe("matchesEventFilters", () => {
  it("пустой фильтр пропускает все ивенты", () => {
    expect(memberEvents.filter((event) => matchesEventFilters(event, filter(), NOW))).toHaveLength(
      memberEvents.length,
    );
  });

  it("фильтрует по категории и статусу", () => {
    expect(ids(memberEvents.filter((event) => matchesEventFilters(event, filter({ categoryId: "cat-tournaments" }), NOW)))).toEqual([
      "ev-valorant",
      "ev-dota",
      "ev-lan",
      "ev-chess",
    ]);
    expect(ids(memberEvents.filter((event) => matchesEventFilters(event, filter({ status: "DRAFT" }), NOW)))).toEqual([
      "ev-competition",
      "ev-chess",
    ]);
    expect(
      memberEvents.filter((event) =>
        matchesEventFilters(event, filter({ categoryId: "cat-tournaments", status: "PUBLISHED" }), NOW),
      ),
    ).toHaveLength(1);
  });

  it("ищет по нескольким словам без учёта регистра в названии и описании", () => {
    const found = memberEvents.filter((event) =>
      matchesEventFilters(event, filter({ query: "  LETHAL микрофон " }), NOW),
    );
    expect(ids(found)).toEqual(["ev-coop"]);

    expect(
      memberEvents.filter((event) => matchesEventFilters(event, filter({ query: "valorant приз" }), NOW)),
    ).toHaveLength(1);
    expect(
      memberEvents.filter((event) => matchesEventFilters(event, filter({ query: "valorant шахматы" }), NOW)),
    ).toHaveLength(0);
  });

  it("scope UPCOMING/PAST/DRAFTS", () => {
    expect(ids(memberEvents.filter((event) => matchesEventFilters(event, filter({ scope: "UPCOMING" }), NOW)))).toEqual([
      "ev-valorant",
      "ev-coop",
      "ev-quiz",
      "ev-meetup",
      "ev-cs2",
    ]);
    expect(ids(memberEvents.filter((event) => matchesEventFilters(event, filter({ scope: "PAST" }), NOW)))).toEqual([
      "ev-artbattle",
      "ev-dota",
      "ev-lan",
      "ev-anniversary",
    ]);
    expect(ids(memberEvents.filter((event) => matchesEventFilters(event, filter({ scope: "DRAFTS" }), NOW)))).toEqual([
      "ev-competition",
      "ev-chess",
    ]);
  });

  it("isEventDatePast: сегодняшняя дата не считается прошедшей", () => {
    expect(isEventDatePast({ date: "2026-12-24" }, NOW)).toBe(false);
    expect(isEventDatePast({ date: "2026-12-23" }, NOW)).toBe(true);
    expect(isEventDatePast({ date: "2026-12-25" }, NOW)).toBe(false);
    expect(isEventDatePast({ date: null }, NOW)).toBe(false);
  });
});

describe("sortEvents", () => {
  it("UPCOMING: ближайшие опубликованные с датой, затем без даты, черновики и прошедшие", () => {
    expect(ids(sortEvents(memberEvents, "UPCOMING", NOW))).toEqual([
      "ev-coop",
      "ev-meetup",
      "ev-valorant",
      "ev-quiz",
      "ev-cs2",
      "ev-competition",
      "ev-chess",
      "ev-artbattle",
      "ev-dota",
      "ev-lan",
      "ev-anniversary",
    ]);
  });

  it("NEWEST сортирует по дате создания (новые первыми)", () => {
    expect(ids(sortEvents(memberEvents, "NEWEST", NOW))).toEqual([
      "ev-competition",
      "ev-chess",
      "ev-cs2",
      "ev-meetup",
      "ev-quiz",
      "ev-coop",
      "ev-valorant",
      "ev-artbattle",
      "ev-dota",
      "ev-lan",
      "ev-anniversary",
    ]);
  });

  it("ACTIVITY сортирует по последней активности", () => {
    const sorted = sortEvents(memberEvents, "ACTIVITY", NOW);
    const times = sorted.map((event) => new Date(event.lastActivityAt).getTime());
    expect(ids(sorted)).toHaveLength(memberEvents.length);
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("TITLE сортирует по названию с русской локалью и не мутирует исходный массив", () => {
    const before = ids(memberEvents);
    const sorted = sortEvents(memberEvents, "TITLE", NOW);
    expect(ids(memberEvents)).toEqual(before);
    const titles = sorted.map((event) => event.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, "ru")));
  });
});

describe("filterAndSortEvents", () => {
  it("комбинирует фильтр и сортировку", () => {
    const result = filterAndSortEvents(memberEvents, filter({ status: "PUBLISHED", scope: "UPCOMING" }), "TITLE", NOW);
    expect(result.every((event) => event.status === "PUBLISHED")).toBe(true);
    expect(ids(result)).toHaveLength(5);
    expect(ids(result)).not.toContain("ev-chess");

    const drafts = filterAndSortEvents(memberEvents, filter({ query: "шахмат" }), "UPCOMING", NOW);
    expect(ids(drafts)).toEqual(["ev-chess"]);
  });
});
