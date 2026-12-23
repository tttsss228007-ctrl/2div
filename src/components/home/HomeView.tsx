"use client";

import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  ChevronRight,
  ClipboardList,
  Clock,
  MessageSquare,
  Plus,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { RoleBadge } from "@/components/ui/StatusBadges";
import { EventCover } from "@/components/events/EventCover";
import { buttonClasses } from "@/components/ui/Button";
import {
  canAccessAdmin,
  canViewEvent,
  hasAnyCreatePermission,
  visibleEventsFor,
} from "@/demo/permissions";
import {
  findUser,
  getActiveUser,
  getActivityTotals,
  getCategoryName,
  getCommentCounts,
  getEventRegistrations,
  getNearestUpcomingEvent,
  getPendingEvents,
  getReactionCounts,
  getTotalEventsMetric,
  getUpcomingPublishedEvents,
} from "@/shared/selectors";
import {
  daysUntil,
  formatCountdown,
  formatEventDateShort,
  formatRelativeTime,
  parseDateOnly,
  pluralize,
  truncate,
} from "@/shared/format";
import type { DemoUser } from "@/demo/types";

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

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  href,
  iconClassName,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  href?: string;
  iconClassName?: string;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-muted">{label}</p>
        <span
          className={clsx(
            "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px] bg-subtle",
            iconClassName ?? "text-muted",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div className="mt-2.5 min-w-0">{value}</div>
      <div className="mt-1.5 text-[12px] leading-4 text-faint">{sub}</div>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="card block p-4 transition-colors hover:border-line-strong focus-visible:outline-2"
      >
        {inner}
      </Link>
    );
  }
  return <div className="card p-4">{inner}</div>;
}

function QuickLink({
  href,
  icon: Icon,
  label,
  description,
  badge,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  description: string;
  badge?: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-[10px] px-2.5 py-2.5 transition-colors hover:bg-hover"
    >
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px] border border-line bg-elevated text-muted transition-colors group-hover:text-ink">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-medium text-ink">{label}</span>
          {badge ? (
            <span className="rounded-full bg-warn-soft px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-warn">
              {badge}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-faint">{description}</span>
      </span>
      <ChevronRight
        className="h-4 w-4 flex-shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-muted"
        aria-hidden
      />
    </Link>
  );
}

function DateTile({ date }: { date: string | null }) {
  if (!date) {
    return (
      <span className="flex h-[62px] w-[54px] flex-shrink-0 flex-col items-center justify-center rounded-[10px] border border-line bg-subtle text-faint">
        <CalendarDays className="h-4 w-4" aria-hidden />
        <span className="mt-1 text-[10px] font-medium">Без даты</span>
      </span>
    );
  }
  const parsed = parseDateOnly(date);
  return (
    <span className="flex h-[62px] w-[54px] flex-shrink-0 flex-col items-center justify-center rounded-[10px] border border-line bg-elevated">
      <span className="text-[18px] font-semibold leading-5 tabular-nums text-ink">
        {String(parsed.getDate()).padStart(2, "0")}
      </span>
      <span className="mt-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-faint">
        {SHORT_MONTHS[parsed.getMonth()]}
      </span>
    </span>
  );
}

function userFirstName(user: DemoUser): string {
  return user.displayName;
}

export function HomeView() {
  const { state } = useDemo();
  if (!state) return null;
  const user = getActiveUser(state);
  const admin = canAccessAdmin(user);
  const canCreate = hasAnyCreatePermission(user, state.categories);

  const totalEvents = getTotalEventsMetric(state);
  const publishedCount = state.events.filter((event) => event.status === "PUBLISHED").length;
  const nearest = getNearestUpcomingEvent(state);
  const activity = getActivityTotals(state);
  const registrationsCount = activity.registrations;
  const commentsAndReactions = activity.comments + activity.reactions;
  const upcoming = getUpcomingPublishedEvents(state);
  const pendingEvents = admin ? getPendingEvents(state) : [];
  const ownPending = pendingEvents.filter((event) => event.authorId === user.id);
  const myPending = state.events.filter(
    (event) =>
      event.authorId === user.id && event.status === "DRAFT" && event.moderationState === "PENDING",
  );

  const visible = visibleEventsFor(state, user);
  const visibleIds = new Set(visible.map((event) => event.id));
  const recentComments = [...state.comments]
    .filter((comment) => visibleIds.has(comment.eventId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const myRegistrations = state.registrations.filter((registration) => registration.userId === user.id);
  const myEvents = state.events.filter((event) => event.authorId === user.id);
  const myComments = state.comments.filter((comment) => comment.authorId === user.id);
  const myReactions = state.reactions.filter((reaction) => reaction.userId === user.id);

  const nearestDays = nearest ? daysUntil(nearest.date) : null;
  const nearestCountdown =
    nearest && nearestDays !== null
      ? nearestDays === 0
        ? "Сегодня"
        : nearestDays === 1
          ? "Завтра"
          : `через ${nearestDays} ${pluralize(nearestDays, "день", "дня", "дней")}`
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            {state.settings.communityName || "2DIV"} · Панель сообщества
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
            С возвращением, {userFirstName(user)}
          </h1>
          <p className="mt-1 max-w-[640px] text-[13.5px] leading-5 text-muted">
            Афиша, заявки и активность сообщества в одном месте. Вы вошли как{" "}
            <span className="font-medium text-ink">{user.displayName}</span> —{" "}
            {user.role === "OWNER"
              ? "владелец сообщества"
              : user.role === "ADMIN"
                ? "администратор сообщества"
                : "участник сообщества"}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate ? (
            <Link href="/events/new" className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" aria-hidden />
              Создать ивент
            </Link>
          ) : null}
          <Link href="/events" className={buttonClasses("secondary", "md")}>
            <CalendarDays className="h-4 w-4" aria-hidden />
            Открыть афишу
          </Link>
        </div>
      </div>

      {admin && pendingEvents.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-card border border-warn/30 bg-warn-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-warn/15 text-warn">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-5 text-ink">
                На модерации: {pendingEvents.length}{" "}
                {pluralize(pendingEvents.length, "ивент", "ивента", "ивентов")}
              </p>
              <p className="mt-0.5 text-[13px] leading-5 text-muted">
                {pendingEvents
                  .slice(0, 2)
                  .map((event) => {
                    const author = findUser(state, event.authorId);
                    return `«${event.title}»${author ? ` — ${author.displayName}` : ""}`;
                  })
                  .join(" · ")}
                {pendingEvents.length > 2 ? ` и ещё ${pendingEvents.length - 2}` : ""}
                {ownPending.length > 0 ? " · среди них есть ваш ивент." : ""}
              </p>
            </div>
          </div>
          <Link
            href="/admin?tab=moderation"
            className={buttonClasses("secondary", "sm", "flex-shrink-0 self-start sm:self-auto")}
          >
            Перейти к модерации
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      ) : !admin && myPending.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-card border border-warn/30 bg-warn-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-warn/15 text-warn">
              <Clock className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-5 text-ink">
                {myPending.length === 1
                  ? "Ваш ивент ждёт проверки"
                  : `${myPending.length} ${pluralize(myPending.length, "ваш ивент ждёт", "ваших ивента ждут", "ваших ивентов ждут")} проверки`}
              </p>
              <p className="mt-0.5 text-[13px] leading-5 text-muted">
                {myPending.map((event) => `«${event.title}»`).join(" · ")} — администраторы скоро
                примут решение. До публикации ивент виден только вам и администрации.
              </p>
            </div>
          </div>
          <Link
            href={`/events?event=${myPending[0].id}`}
            className={buttonClasses("secondary", "sm", "flex-shrink-0 self-start sm:self-auto")}
          >
            Открыть ивент
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      ) : null}

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Всего ивентов"
          iconClassName="text-accent"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {totalEvents}
            </p>
          }
          sub={`${publishedCount} ${pluralize(publishedCount, "опубликован", "опубликовано", "опубликовано")} сейчас · без черновиков и архива`}
        />
        <StatCard
          icon={CalendarClock}
          label="Ближайший ивент"
          iconClassName="text-warn"
          href={nearest ? `/events?event=${nearest.id}` : undefined}
          value={
            nearest ? (
              <p className="line-clamp-2 text-[15px] font-semibold leading-[21px] tracking-[-0.01em] text-ink">
                {nearest.title}
              </p>
            ) : (
              <p className="text-[15px] font-semibold leading-[21px] text-ink">Пока не запланирован</p>
            )
          }
          sub={
            nearest ? (
              <>
                {formatEventDateShort(nearest.date, nearest.time)} · {nearestCountdown ?? formatCountdown(nearest.date)}
              </>
            ) : (
              "Опубликуйте ивент с датой — он появится здесь"
            )
          }
        />
        <StatCard
          icon={ClipboardList}
          label="Заявок на ивенты"
          iconClassName="text-info"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {registrationsCount}
            </p>
          }
          sub={`${openRegistrationEvents(state.events.filter((e) => e.registrationEnabled && e.status === "PUBLISHED"))} ${pluralize(openRegistrationEvents(state.events.filter((e) => e.registrationEnabled && e.status === "PUBLISHED")), "ивент", "ивента", "ивентов")} с открытой регистрацией`}
        />
        <StatCard
          icon={Activity}
          label="Активность сообщества"
          iconClassName="text-violet"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {commentsAndReactions}
            </p>
          }
          sub={`${activity.comments} ${pluralize(activity.comments, "комментарий", "комментария", "комментариев")} · ${activity.reactions} ${pluralize(activity.reactions, "реакция", "реакции", "реакций")}`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <section className="card overflow-hidden" aria-labelledby="home-upcoming-heading">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div>
                <h2
                  id="home-upcoming-heading"
                  className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
                >
                  Ближайшие ивенты
                </h2>
                <p className="mt-0.5 text-[12.5px] text-faint">
                  Опубликованные ивенты с датой в будущем или сегодня
                </p>
              </div>
              <Link
                href="/events"
                className="inline-flex flex-shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                Все ивенты
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="Впереди пока нет ивентов"
                description="Как только появится опубликованный ивент с датой, он окажется здесь."
                compact
                className="m-4 border-0"
                action={
                  canCreate ? (
                    <Link href="/events/new" className={buttonClasses("primary", "sm")}>
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Создать ивент
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.slice(0, 4).map((event) => {
                  const registrationsCountForEvent = getEventRegistrations(state, event.id).length;
                  const commentsCount = getCommentCounts(state).get(event.id) ?? 0;
                  const reactionsCount = getReactionCounts(state).get(event.id) ?? 0;
                  const author = findUser(state, event.authorId);
                  const countdown = formatCountdown(event.date);
                  return (
                    <li key={event.id}>
                      <Link
                        href={`/events?event=${event.id}`}
                        className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-hover/50 sm:px-5"
                      >
                        <DateTile date={event.date} />
                        <span className="hidden h-[62px] w-[96px] flex-shrink-0 overflow-hidden rounded-[10px] border border-line bg-subtle sm:block">
                          <EventCover src={event.image} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="outline">{getCategoryName(state, event.categoryId)}</Badge>
                            <Badge tone={countdown === "Сегодня" || countdown === "Завтра" ? "accent" : "neutral"}>
                              {countdown}
                            </Badge>
                          </span>
                          <span className="mt-1 block truncate text-[14.5px] font-semibold tracking-[-0.01em] text-ink">
                            {event.title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                            <span>{formatEventDateShort(event.date, event.time)}</span>
                            <span>
                              {event.registrationEnabled
                                ? event.registrationLimit !== null
                                  ? `Заявки ${registrationsCountForEvent} / ${event.registrationLimit}`
                                  : `Заявок: ${registrationsCountForEvent}`
                                : "Свободный вход"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3.5 w-3.5 text-faint" aria-hidden />
                              {commentsCount}
                            </span>
                            <span className="text-faint">Реакции: {reactionsCount}</span>
                            {author ? <span className="hidden text-faint md:inline">· {author.displayName}</span> : null}
                          </span>
                        </span>
                        <ChevronRight
                          className="h-4 w-4 flex-shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-muted"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden" aria-labelledby="home-comments-heading">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div>
                <h2
                  id="home-comments-heading"
                  className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
                >
                  Последние комментарии
                </h2>
                <p className="mt-0.5 text-[12.5px] text-faint">
                  Что обсуждают участники в афише
                </p>
              </div>
              <Link
                href="/events"
                className="inline-flex flex-shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                К обсуждениям
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            {recentComments.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title="Комментариев пока нет"
                description="Откройте любой ивент в афише и начните обсуждение первым."
                compact
                className="m-4 border-0"
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentComments.map((comment) => {
                  const event = state.events.find((candidate) => candidate.id === comment.eventId);
                  const author = findUser(state, comment.authorId);
                  const authorName = author?.displayName ?? "Неизвестный участник";
                  const canOpen = event ? canViewEvent(user, event) : false;
                  return (
                    <li key={comment.id} className="px-4 py-3.5 sm:px-5">
                      <div className="flex items-start gap-3">
                        <Avatar
                          name={authorName}
                          color={author?.avatarColor ?? "#8b9cf7"}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-[13px] font-semibold text-ink">{authorName}</span>
                            {author && author.id === event?.authorId ? (
                              <Badge tone="accent">Организатор</Badge>
                            ) : author && author.role !== "MEMBER" ? (
                              <RoleBadge role={author.role} />
                            ) : null}
                            <span className="text-[11.5px] text-faint">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-[13.5px] leading-5 text-muted">
                            {comment.body}
                          </p>
                          {event && canOpen ? (
                            <Link
                              href={`/events?event=${event.id}`}
                              className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md text-[12.5px] font-medium text-accent transition-colors hover:text-accent-hover"
                            >
                              <span className="truncate">К ивенту «{truncate(event.title, 46)}»</span>
                              <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-4">
          <section className="card p-3" aria-labelledby="home-quick-heading">
            <div className="px-2 pb-1.5 pt-1.5">
              <h2 id="home-quick-heading" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                Быстрые переходы
              </h2>
              <p className="mt-0.5 text-[12.5px] text-faint">Частые действия и разделы</p>
            </div>
            <nav className="mt-1 flex flex-col gap-0.5" aria-label="Быстрые переходы">
              <QuickLink
                href="/events"
                icon={CalendarDays}
                label="Афиша ивентов"
                description="Лента, сетка, фильтры и поиск"
              />
              {canCreate ? (
                <QuickLink
                  href="/events/new"
                  icon={Plus}
                  label="Создать ивент"
                  description="Форма с полями регистрации"
                />
              ) : null}
              <QuickLink
                href="/analytics"
                icon={ChartColumn}
                label="Аналитика"
                description="Динамика, статусы и вовлечённость"
              />
              {admin ? (
                <QuickLink
                  href="/admin?tab=moderation"
                  icon={ShieldCheck}
                  label="Модерация и управление"
                  description="Ивенты, роли, категории, журнал"
                  badge={getPendingEvents(state).length > 0 ? String(getPendingEvents(state).length) : undefined}
                />
              ) : null}
              <QuickLink
                href="/profile"
                icon={UserCog}
                label="Профиль и настройки"
                description="Био, уведомления, мои заявки"
              />
            </nav>
          </section>

          <section className="card p-4" aria-labelledby="home-me-heading">
            <div className="flex items-center gap-3">
              <Avatar name={user.displayName} color={user.avatarColor} size="md" />
              <div className="min-w-0 flex-1">
                <h2 id="home-me-heading" className="truncate text-[14px] font-semibold text-ink">
                  {user.displayName}
                </h2>
                <p className="truncate text-[12.5px] text-faint">@{user.username}</p>
              </div>
              <RoleBadge role={user.role} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="text-[11.5px] text-faint">Мои заявки</dt>
                <dd className="mt-0.5 text-[19px] font-semibold leading-6 tabular-nums text-ink">
                  {myRegistrations.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="text-[11.5px] text-faint">Мои ивенты</dt>
                <dd className="mt-0.5 text-[19px] font-semibold leading-6 tabular-nums text-ink">
                  {myEvents.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="text-[11.5px] text-faint">Комментарии</dt>
                <dd className="mt-0.5 text-[19px] font-semibold leading-6 tabular-nums text-ink">
                  {myComments.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="text-[11.5px] text-faint">Реакции</dt>
                <dd className="mt-0.5 text-[19px] font-semibold leading-6 tabular-nums text-ink">
                  {myReactions.length}
                </dd>
              </div>
            </dl>
            <Link
              href="/profile"
              className={buttonClasses("secondary", "sm", "mt-3.5 w-full")}
            >
              Открыть профиль
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function openRegistrationEvents(events: { id: string; registrationEnabled: boolean; registrationLimit: number | null }[]): number {
  return events.length;
}
