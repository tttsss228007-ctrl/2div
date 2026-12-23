import type { DemoEvent, EventStatus } from "@/demo/types";
import { eventSortTime } from "@/shared/format";

export type EventScope = "ALL" | "UPCOMING" | "PAST" | "DRAFTS";
export type EventSort = "UPCOMING" | "NEWEST" | "ACTIVITY" | "TITLE";

export interface EventFilterState {
  query: string;
  categoryId: string;
  status: "ALL" | EventStatus;
  scope: EventScope;
}

export const SCOPE_LABELS: Record<EventScope, string> = {
  ALL: "Все ивенты",
  UPCOMING: "Предстоящие",
  PAST: "Прошедшие",
  DRAFTS: "Черновики",
};

export const SORT_LABELS: Record<EventSort, string> = {
  UPCOMING: "Сначала ближайшие",
  NEWEST: "Сначала новые",
  ACTIVITY: "По активности",
  TITLE: "По названию",
};

function startOfToday(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
}

export function isEventDatePast(event: Pick<DemoEvent, "date">, now: Date = new Date()): boolean {
  if (!event.date) return false;
  const [y, m, d] = event.date.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1, 23, 59, 59).getTime();
  return date < startOfToday(now);
}

function isUpcomingPublished(event: DemoEvent, now: Date): boolean {
  return event.status === "PUBLISHED" && !isEventDatePast(event, now);
}

function isPastEvent(event: DemoEvent, now: Date): boolean {
  if (event.status === "COMPLETED" || event.status === "CANCELLED" || event.status === "ARCHIVED") {
    return true;
  }
  return event.status === "PUBLISHED" && isEventDatePast(event, now);
}

export function matchesEventFilters(
  event: DemoEvent,
  filter: EventFilterState,
  now: Date = new Date(),
): boolean {
  if (filter.categoryId !== "ALL" && event.categoryId !== filter.categoryId) return false;
  if (filter.status !== "ALL" && event.status !== filter.status) return false;

  if (filter.scope === "UPCOMING" && !isUpcomingPublished(event, now)) return false;
  if (filter.scope === "PAST" && !isPastEvent(event, now)) return false;
  if (filter.scope === "DRAFTS" && event.status !== "DRAFT") return false;

  const tokens = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length > 0) {
    const haystack = `${event.title}\n${event.description}`.toLowerCase();
    for (const token of tokens) {
      if (!haystack.includes(token)) return false;
    }
  }
  return true;
}

function defaultUpcomingRank(event: DemoEvent, now: Date): number {
  if (event.status === "PUBLISHED") {
    if (!event.date) return 1;
    return isEventDatePast(event, now) ? 3 : 0;
  }
  if (event.status === "DRAFT") return 2;
  return 4;
}

function compareTitles(a: DemoEvent, b: DemoEvent): number {
  return a.title.localeCompare(b.title, "ru");
}

export function sortEvents(events: DemoEvent[], sort: EventSort, now: Date = new Date()): DemoEvent[] {
  const list = [...events];
  switch (sort) {
    case "NEWEST":
      return list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || compareTitles(a, b),
      );
    case "ACTIVITY":
      return list.sort(
        (a, b) =>
          new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime() ||
          compareTitles(a, b),
      );
    case "TITLE":
      return list.sort(compareTitles);
    case "UPCOMING":
    default:
      return list.sort((a, b) => {
        const rankDiff = defaultUpcomingRank(a, now) - defaultUpcomingRank(b, now);
        if (rankDiff !== 0) return rankDiff;
        const rank = defaultUpcomingRank(a, now);
        if (rank === 0) {
          return (eventSortTime(a) ?? 0) - (eventSortTime(b) ?? 0) || compareTitles(a, b);
        }
        if (rank === 1) {
          return (
            new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime() ||
            compareTitles(a, b)
          );
        }
        if (rank === 2) {
          return (
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime() ||
            compareTitles(a, b)
          );
        }
        if (rank === 3) {
          return (eventSortTime(b) ?? 0) - (eventSortTime(a) ?? 0) || compareTitles(a, b);
        }
        return (
          (eventSortTime(b) ?? new Date(b.updatedAt).getTime()) -
            (eventSortTime(a) ?? new Date(a.updatedAt).getTime()) || compareTitles(a, b)
        );
      });
  }
}

export function filterAndSortEvents(
  events: DemoEvent[],
  filter: EventFilterState,
  sort: EventSort,
  now: Date = new Date(),
): DemoEvent[] {
  return sortEvents(
    events.filter((event) => matchesEventFilters(event, filter, now)),
    sort,
    now,
  );
}
