import { addDays, toDateOnly } from "@/shared/format";
import type { DemoState, EventStatus, ReactionType } from "@/demo/types";
import { REACTION_TYPES, STATUS_LABELS } from "@/shared/constants";

export interface WeeklyActivityPoint {
  weekStart: string;
  weekEnd: string;
  label: string;
  rangeLabel: string;
  registrations: number;
  comments: number;
  reactions: number;
  total: number;
}

export function startOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const day = copy.getDay();
  const diff = (day + 6) % 7; // Monday = 0
  copy.setDate(copy.getDate() - diff);
  return copy;
}

const SHORT_MONTHS = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];

export function formatDayMonth(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

/**
 * Weekly activity for the last `weeks` weeks (oldest first, current week last).
 * Activity = registrations + comments + reactions created within each week.
 */
export function getWeeklyActivity(
  state: DemoState,
  now: Date = new Date(),
  weeks = 8,
): WeeklyActivityPoint[] {
  const currentWeekStart = startOfWeek(now);
  const points: WeeklyActivityPoint[] = [];
  const buckets: { start: number; end: number; point: WeeklyActivityPoint }[] = [];

  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(currentWeekStart, -7 * i);
    const end = addDays(start, 7);
    const weekEnd = addDays(start, 6);
    const point: WeeklyActivityPoint = {
      weekStart: toDateOnly(start),
      weekEnd: toDateOnly(weekEnd),
      label: formatDayMonth(start),
      rangeLabel: `${formatDayMonth(start)} — ${formatDayMonth(weekEnd)}`,
      registrations: 0,
      comments: 0,
      reactions: 0,
      total: 0,
    };
    points.push(point);
    buckets.push({ start: start.getTime(), end: end.getTime(), point });
  }

  const inBucket = (iso: string): WeeklyActivityPoint | null => {
    const time = new Date(iso).getTime();
    if (Number.isNaN(time)) return null;
    for (const bucket of buckets) {
      if (time >= bucket.start && time < bucket.end) return bucket.point;
    }
    return null;
  };

  for (const registration of state.registrations) {
    const point = inBucket(registration.createdAt);
    if (point) {
      point.registrations += 1;
      point.total += 1;
    }
  }
  for (const comment of state.comments) {
    const point = inBucket(comment.createdAt);
    if (point) {
      point.comments += 1;
      point.total += 1;
    }
  }
  for (const reaction of state.reactions) {
    const point = inBucket(reaction.createdAt);
    if (point) {
      point.reactions += 1;
      point.total += 1;
    }
  }

  return points;
}

export interface StatusDatum {
  status: EventStatus;
  label: string;
  count: number;
  share: number;
}

export function getStatusBreakdown(events: { status: EventStatus }[]): StatusDatum[] {
  const order: EventStatus[] = ["PUBLISHED", "DRAFT", "COMPLETED", "CANCELLED", "ARCHIVED"];
  const total = events.length;
  return order.map((status) => {
    const count = events.filter((event) => event.status === status).length;
    return {
      status,
      label: STATUS_LABELS[status],
      count,
      share: total === 0 ? 0 : count / total,
    };
  });
}

export interface EventEngagement {
  eventId: string;
  registrations: number;
  comments: number;
  reactions: number;
  total: number;
}

export function getEventEngagement(state: DemoState): Map<string, EventEngagement> {
  const map = new Map<string, EventEngagement>();
  const ensure = (eventId: string): EventEngagement => {
    let entry = map.get(eventId);
    if (!entry) {
      entry = { eventId, registrations: 0, comments: 0, reactions: 0, total: 0 };
      map.set(eventId, entry);
    }
    return entry;
  };
  for (const registration of state.registrations) {
    const entry = ensure(registration.eventId);
    entry.registrations += 1;
    entry.total += 1;
  }
  for (const comment of state.comments) {
    const entry = ensure(comment.eventId);
    entry.comments += 1;
    entry.total += 1;
  }
  for (const reaction of state.reactions) {
    const entry = ensure(reaction.eventId);
    entry.reactions += 1;
    entry.total += 1;
  }
  return map;
}

export interface ReactionDatum {
  type: ReactionType;
  count: number;
}

export function getReactionBreakdown(state: DemoState): ReactionDatum[] {
  return REACTION_TYPES.map((type) => ({
    type,
    count: state.reactions.filter((reaction) => reaction.type === type).length,
  }));
}
