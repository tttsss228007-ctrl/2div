"use client";

import { clsx } from "clsx";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  SmilePlus,
  Users,
} from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { Badge } from "@/components/ui/Badge";
import { ModerationBadge, StatusBadge } from "@/components/ui/StatusBadges";
import { Avatar } from "@/components/ui/Avatar";
import { EventCover } from "@/components/events/EventCover";
import { EventExpanded } from "@/components/events/EventExpanded";
import {
  findUser,
  getActiveUser,
  getCategoryName,
  getCommentCounts,
  getEventRegistrations,
  getReactionCounts,
  isEventInPast,
} from "@/shared/selectors";
import {
  formatCountdown,
  formatEventDateShort,
  truncate,
} from "@/shared/format";
import type { DemoEvent } from "@/demo/types";

export type EventsViewMode = "feed" | "grid";

export function EventCard({
  event,
  expanded,
  view,
  onToggle,
  onOpenRegistration,
  onOpenComments,
  onOpenApplications,
}: {
  event: DemoEvent;
  expanded: boolean;
  view: EventsViewMode;
  onToggle: (eventId: string) => void;
  onOpenRegistration: (eventId: string) => void;
  onOpenComments: (eventId: string, focusComposer?: boolean) => void;
  onOpenApplications: (eventId: string) => void;
}) {
  const { state } = useDemo();
  if (!state) return null;

  const user = getActiveUser(state);
  const author = findUser(state, event.authorId);
  const categoryName = getCategoryName(state, event.categoryId);
  const registrationsCount = getEventRegistrations(state, event.id).length;
  const commentsCount = getCommentCounts(state).get(event.id) ?? 0;
  const reactionsTotal = getReactionCounts(state).get(event.id) ?? 0;
  const limit = event.registrationLimit;
  const isFull = event.registrationEnabled && limit !== null && registrationsCount >= limit;
  const isMine = event.authorId === user.id;
  const isPastDate = isEventInPast(event);
  const dateLabel = formatEventDateShort(event.date, event.time);
  const countdown =
    event.status === "PUBLISHED" && event.date && !isPastDate ? formatCountdown(event.date) : null;
  const showModeration = event.status === "DRAFT" && event.moderationState !== "NONE";

  const horizontal = expanded || view === "feed";

  const registrationLabel = !event.registrationEnabled
    ? "Свободный вход"
    : limit !== null
      ? `Заявки ${registrationsCount} / ${limit}`
      : `Заявок: ${registrationsCount}`;

  return (
    <article
      id={`event-card-${event.id}`}
      data-event-id={event.id}
      data-expanded={expanded ? "true" : "false"}
      className={clsx(
        "card scroll-mt-20 overflow-hidden transition-colors",
        expanded
          ? "col-span-full border-accent/50 shadow-[0_0_0_1px_var(--accent-soft)]"
          : "hover:border-line-strong",
      )}
    >
      <button
        type="button"
        data-event-toggle={event.id}
        aria-expanded={expanded}
        aria-controls={expanded ? `event-panel-${event.id}` : undefined}
        aria-label={`${expanded ? "Свернуть" : "Открыть"} ивент «${event.title}»`}
        onClick={() => onToggle(event.id)}
        className={clsx(
          "group relative w-full text-left transition-colors hover:bg-hover/40",
          horizontal ? "flex items-stretch gap-3 p-3 sm:gap-4 sm:p-4" : "flex flex-col",
          expanded && "bg-hover/30",
        )}
      >
        {expanded ? (
          <span
            className="absolute inset-y-0 left-0 w-[3px] bg-accent"
            aria-hidden
          />
        ) : null}

        {horizontal ? (
          <span
            className={clsx(
              "relative flex-shrink-0 overflow-hidden rounded-[10px] border border-line bg-subtle",
              expanded
                ? "h-[96px] w-[96px] sm:h-[136px] sm:w-[208px]"
                : "h-[92px] w-[92px] sm:h-[132px] sm:w-[196px]",
            )}
          >
            <EventCover src={event.image} />
          </span>
        ) : (
          <span className="relative block h-[148px] w-full flex-shrink-0 overflow-hidden border-b border-line bg-subtle">
            <EventCover src={event.image} />
            {countdown ? (
              <span className="absolute left-3 top-3 rounded-full border border-line bg-canvas/85 px-2 py-0.5 text-[11px] font-medium leading-4 text-ink backdrop-blur-sm">
                {countdown}
              </span>
            ) : null}
          </span>
        )}

        <span className={clsx("flex min-w-0 flex-1 flex-col", !horizontal && "p-4")}>
          <span className="flex flex-wrap items-center gap-1.5">
            <Badge tone="outline">{categoryName}</Badge>
            <StatusBadge status={event.status} />
            {showModeration ? <ModerationBadge state={event.moderationState} /> : null}
            {isMine ? <Badge tone="neutral">Вы организатор</Badge> : null}
            {isFull ? <Badge tone="warn">Мест нет</Badge> : null}
          </span>

          <span className="mt-1.5 flex items-start gap-2">
            <span
              className={clsx(
                "min-w-0 flex-1 font-semibold tracking-[-0.015em] text-ink",
                horizontal ? "line-clamp-2 text-[15.5px] leading-[22px] sm:text-[17px] sm:leading-6" : "line-clamp-2 text-[15.5px] leading-[22px]",
              )}
            >
              {event.title}
            </span>
            <span
              className={clsx(
                "mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-faint transition-colors",
                expanded ? "bg-accent-soft text-accent" : "group-hover:bg-hover group-hover:text-ink",
              )}
              aria-hidden
            >
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </span>

          <span
            className={clsx(
              "mt-1 text-[13px] leading-[19px] text-muted",
              horizontal ? "line-clamp-2" : "line-clamp-2",
            )}
          >
            {truncate(event.description.replace(/\s+/g, " "), horizontal ? 190 : 130)}
          </span>

          <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 flex-shrink-0 text-faint" aria-hidden />
              <span className="whitespace-nowrap">{dateLabel}</span>
              {countdown && horizontal ? (
                <span className="whitespace-nowrap text-faint">· {countdown}</span>
              ) : null}
              {!event.date && event.status === "PUBLISHED" && event.registrationEnabled ? (
                <span className="whitespace-nowrap text-faint">· дата уточняется</span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 flex-shrink-0 text-faint" aria-hidden />
              <span className="whitespace-nowrap">{registrationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5" title="Комментарии">
              <MessageSquare className="h-3.5 w-3.5 flex-shrink-0 text-faint" aria-hidden />
              <span className="tabular-nums">{commentsCount}</span>
            </span>
            <span className="inline-flex items-center gap-1.5" title="Реакции">
              <SmilePlus className="h-3.5 w-3.5 flex-shrink-0 text-faint" aria-hidden />
              <span className="tabular-nums">{reactionsTotal}</span>
            </span>
            {author ? (
              <span className="ml-auto hidden items-center gap-1.5 sm:inline-flex">
                <Avatar name={author.displayName} color={author.avatarColor} size="xs" />
                <span className="max-w-[120px] truncate">{author.displayName}</span>
              </span>
            ) : null}
          </span>
        </span>
      </button>

      {expanded ? (
        <EventExpanded
          event={event}
          onOpenRegistration={onOpenRegistration}
          onOpenComments={onOpenComments}
          onOpenApplications={onOpenApplications}
          onCollapse={() => onToggle(event.id)}
        />
      ) : null}
    </article>
  );
}
