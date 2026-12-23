import { eventSortTime, parseDateOnly } from "@/shared/format";
import type {
  DemoEvent,
  DemoState,
  DemoUser,
  EventComment,
  ReactionType,
} from "@/demo/types";
import { REACTION_TYPES } from "@/shared/constants";

export function getActiveUser(state: DemoState): DemoUser {
  return state.users.find((user) => user.id === state.activeUserId) ?? state.users[0];
}

export function findUser(state: DemoState, userId: string | null | undefined): DemoUser | null {
  if (!userId) return null;
  return state.users.find((user) => user.id === userId) ?? null;
}

export function getCategoryName(state: DemoState, categoryId: string): string {
  return state.categories.find((category) => category.id === categoryId)?.name ?? "Без категории";
}

export function getEventRegistrations(state: DemoState, eventId: string) {
  return state.registrations.filter((registration) => registration.eventId === eventId);
}

export function getRegistrationCounts(state: DemoState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const registration of state.registrations) {
    counts.set(registration.eventId, (counts.get(registration.eventId) ?? 0) + 1);
  }
  return counts;
}

export function getEventComments(state: DemoState, eventId: string): EventComment[] {
  return state.comments
    .filter((comment) => comment.eventId === eventId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function getCommentCounts(state: DemoState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const comment of state.comments) {
    counts.set(comment.eventId, (counts.get(comment.eventId) ?? 0) + 1);
  }
  return counts;
}

export interface ReactionSummary {
  counts: Record<ReactionType, number>;
  total: number;
  mine: ReactionType | null;
}

export function getReactionSummary(
  state: DemoState,
  eventId: string,
  userId?: string | null,
): ReactionSummary {
  const counts = Object.fromEntries(REACTION_TYPES.map((type) => [type, 0])) as Record<
    ReactionType,
    number
  >;
  let total = 0;
  let mine: ReactionType | null = null;
  for (const reaction of state.reactions) {
    if (reaction.eventId !== eventId) continue;
    counts[reaction.type] += 1;
    total += 1;
    if (userId && reaction.userId === userId) mine = reaction.type;
  }
  return { counts, total, mine };
}

export function getReactionCounts(state: DemoState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reaction of state.reactions) {
    counts.set(reaction.eventId, (counts.get(reaction.eventId) ?? 0) + 1);
  }
  return counts;
}

export function getUpcomingPublishedEvents(state: DemoState, now: Date = new Date()): DemoEvent[] {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
  return state.events
    .filter((event) => {
      if (event.status !== "PUBLISHED") return false;
      const sortTime = eventSortTime(event);
      return sortTime !== null && sortTime >= todayStart;
    })
    .sort((a, b) => (eventSortTime(a) ?? 0) - (eventSortTime(b) ?? 0));
}

export function getNearestUpcomingEvent(state: DemoState, now: Date = new Date()): DemoEvent | null {
  return getUpcomingPublishedEvents(state, now)[0] ?? null;
}

export function isEventInPast(event: DemoEvent, now: Date = new Date()): boolean {
  if (!event.date) return false;
  const target = parseDateOnly(event.date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  return target.getTime() < today.getTime();
}

/** Total events metric: excludes drafts and archived items. */
export function getTotalEventsMetric(state: DemoState): number {
  return state.events.filter((event) => event.status !== "DRAFT" && event.status !== "ARCHIVED").length;
}

export function getPendingEvents(state: DemoState): DemoEvent[] {
  return state.events
    .filter((event) => event.status === "DRAFT" && event.moderationState === "PENDING")
    .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
}

export interface ActivityTotals {
  registrations: number;
  comments: number;
  reactions: number;
  total: number;
}

export function getActivityTotals(state: DemoState): ActivityTotals {
  return {
    registrations: state.registrations.length,
    comments: state.comments.length,
    reactions: state.reactions.length,
    total: state.registrations.length + state.comments.length + state.reactions.length,
  };
}

export function unreadNotificationsFor(state: DemoState, userId: string) {
  return state.notifications.filter((n) => n.userId === userId && !n.readAt);
}
