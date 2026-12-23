"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  CalendarClock,
  ChartColumn,
  ChevronRight,
  ClipboardList,
  Info,
  MessageSquare,
  SmilePlus,
  TrendingUp,
} from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Badge } from "@/components/ui/Badge";
import { StatusBadge } from "@/components/ui/StatusBadges";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActivityChart } from "@/components/analytics/ActivityChart";
import { isAdminOrOwner, visibleEventsFor } from "@/demo/permissions";
import {
  getEventEngagement,
  getReactionBreakdown,
  getStatusBreakdown,
  getWeeklyActivity,
} from "@/shared/analytics";
import { REACTIONS, STATUS_LABELS } from "@/shared/constants";
import {
  daysUntil,
  formatCountdown,
  formatEventDateShort,
  formatRelativeTime,
  pluralize,
  truncate,
} from "@/shared/format";
import {
  getActiveUser,
  getActivityTotals,
  getCategoryName,
  getNearestUpcomingEvent,
  getTotalEventsMetric,
} from "@/shared/selectors";
import type { DemoState, EventStatus } from "@/demo/types";

const STATUS_BAR_COLOR: Record<EventStatus, string> = {
  PUBLISHED: "var(--accent)",
  DRAFT: "var(--info)",
  COMPLETED: "var(--violet)",
  CANCELLED: "var(--danger)",
  ARCHIVED: "var(--faint)",
};

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  iconClassName,
}: {
  icon: typeof ChartColumn;
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  iconClassName?: string;
}) {
  return (
    <div className="card p-4">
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
    </div>
  );
}

function AnalyticsContent({ state }: { state: DemoState }) {
  const user = getActiveUser(state);
  const admin = isAdminOrOwner(user);
  const scopedEvents = useMemo(
    () => (admin ? state.events : visibleEventsFor(state, user)),
    [admin, state, user],
  );
  const scopedState = useMemo<DemoState>(() => {
    const ids = new Set(scopedEvents.map((event) => event.id));
    return {
      ...state,
      events: scopedEvents,
      registrations: state.registrations.filter((registration) => ids.has(registration.eventId)),
      comments: state.comments.filter((comment) => ids.has(comment.eventId)),
      reactions: state.reactions.filter((reaction) => ids.has(reaction.eventId)),
    };
  }, [scopedEvents, state]);

  const now = new Date();
  const weekly = useMemo(() => getWeeklyActivity(scopedState, now, 8), [scopedState]); // eslint-disable-line react-hooks/exhaustive-deps
  const statusBreakdown = useMemo(() => getStatusBreakdown(scopedEvents), [scopedEvents]);
  const engagement = useMemo(() => getEventEngagement(scopedState), [scopedState]);
  const reactions = useMemo(() => getReactionBreakdown(scopedState), [scopedState]);

  const metricEvents = scopedEvents.filter(
    (event) => event.status !== "DRAFT" && event.status !== "ARCHIVED",
  );
  const totalMetric = getTotalEventsMetric(scopedState);
  const publishedCount = scopedEvents.filter((event) => event.status === "PUBLISHED").length;
  const completedCount = scopedEvents.filter((event) => event.status === "COMPLETED").length;
  const cancelledCount = scopedEvents.filter((event) => event.status === "CANCELLED").length;
  const nearest = getNearestUpcomingEvent(scopedState, now);
  const activity = getActivityTotals(scopedState);
  const registrationsTotal = activity.registrations;
  const activityTotal = activity.comments + activity.reactions;
  const reactionsTotal = reactions.reduce((sum, item) => sum + item.count, 0);

  const nearestDays = nearest ? daysUntil(nearest.date, now) : null;
  const nearestCountdown =
    nearest && nearestDays !== null
      ? nearestDays === 0
        ? "Сегодня"
        : nearestDays === 1
          ? "Завтра"
          : `через ${nearestDays} ${pluralize(nearestDays, "день", "дня", "дней")}`
      : null;

  const eventsWithActivity = scopedEvents.filter((event) => {
    const entry = engagement.get(event.id);
    return entry ? entry.total > 0 : false;
  });
  const topEvents = [...eventsWithActivity]
    .sort((a, b) => {
      const diff = (engagement.get(b.id)?.total ?? 0) - (engagement.get(a.id)?.total ?? 0);
      if (diff !== 0) return diff;
      return a.title.localeCompare(b.title, "ru");
    })
    .slice(0, 5);
  const maxTopTotal = topEvents.length
    ? Math.max(engagement.get(topEvents[0].id)?.total ?? 1, 1)
    : 1;

  const categoryRows = state.categories
    .map((category) => {
      const events = scopedEvents.filter((event) => event.categoryId === category.id);
      let registrations = 0;
      let comments = 0;
      let reactionsCount = 0;
      for (const event of events) {
        const entry = engagement.get(event.id);
        if (!entry) continue;
        registrations += entry.registrations;
        comments += entry.comments;
        reactionsCount += entry.reactions;
      }
      return {
        category,
        events: events.length,
        published: events.filter((event) => event.status === "PUBLISHED").length,
        registrations,
        comments,
        reactions: reactionsCount,
        total: registrations + comments + reactionsCount,
      };
    })
    .sort((a, b) => b.total - a.total || a.category.name.localeCompare(b.category.name, "ru"));
  const maxCategoryTotal = Math.max(...categoryRows.map((row) => row.total), 1);

  const weeklyTotals = weekly.reduce(
    (acc, point) => ({
      registrations: acc.registrations + point.registrations,
      comments: acc.comments + point.comments,
      reactions: acc.reactions + point.reactions,
      total: acc.total + point.total,
    }),
    { registrations: 0, comments: 0, reactions: 0, total: 0 },
  );
  const bestWeek = weekly.reduce<(typeof weekly)[number] | null>(
    (best, point) => (best === null || point.total > best.total ? point : best),
    null,
  );

  const recentActivity = [...scopedState.registrations.map((r) => r.createdAt), ...scopedState.comments.map((c) => c.createdAt)]
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            Метрики сообщества
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
            Аналитика
          </h1>
          <p className="mt-1 max-w-[640px] text-[13.5px] leading-5 text-muted">
            Динамика заявок, комментариев и реакций за последние 8 недель, статусы ивентов и
            вовлечённость по категориям.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="outline">
            {admin ? "Область: все ивенты" : "Область: доступные вам ивенты"}
          </Badge>
          {recentActivity ? (
            <span className="text-[12px] text-faint">
              Последнее действие {formatRelativeTime(recentActivity, now)}
            </span>
          ) : null}
        </div>
      </div>

      {!admin ? (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-subtle/70 px-4 py-3 text-[12.5px] leading-[18px] text-muted">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
          <span>
            Вы вошли как участник: в сводку попадают только видимые вам ивенты, включая ваши
            черновики. Администраторы видят полную картину по всем ивентам сообщества.
          </span>
        </div>
      ) : null}

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={ChartColumn}
          label="Всего ивентов"
          iconClassName="text-accent"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {totalMetric}
            </p>
          }
          sub={`${publishedCount} ${pluralize(publishedCount, "опубликован", "опубликовано", "опубликовано")} · ${completedCount} ${pluralize(completedCount, "завершён", "завершено", "завершено")} · ${cancelledCount} ${pluralize(cancelledCount, "отменён", "отменено", "отменено")} · без черновиков и архива`}
        />
        <MetricCard
          icon={CalendarClock}
          label="Ближайший ивент"
          iconClassName="text-warn"
          value={
            nearest ? (
              <Link
                href={`/events?event=${nearest.id}`}
                className="line-clamp-2 text-[15px] font-semibold leading-[21px] tracking-[-0.01em] text-ink transition-colors hover:text-accent"
              >
                {nearest.title}
              </Link>
            ) : (
              <p className="text-[15px] font-semibold leading-[21px] text-ink">Пока не запланирован</p>
            )
          }
          sub={
            nearest ? (
              <>
                {formatEventDateShort(nearest.date, nearest.time)} ·{" "}
                {nearestCountdown ?? formatCountdown(nearest.date, now)}
              </>
            ) : (
              "Нужен опубликованный ивент с датой"
            )
          }
        />
        <MetricCard
          icon={ClipboardList}
          label="Заявки на ивенты"
          iconClassName="text-info"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {registrationsTotal}
            </p>
          }
          sub={`${metricEvents.filter((event) => event.registrationEnabled).length} ${pluralize(metricEvents.filter((event) => event.registrationEnabled).length, "ивент", "ивента", "ивентов")} с включённой регистрацией`}
        />
        <MetricCard
          icon={Activity}
          label="Активность"
          iconClassName="text-violet"
          value={
            <p className="text-[26px] font-semibold leading-8 tabular-nums tracking-[-0.02em] text-ink">
              {activityTotal}
            </p>
          }
          sub={`${activity.comments} ${pluralize(activity.comments, "комментарий", "комментария", "комментариев")} · ${activity.reactions} ${pluralize(activity.reactions, "реакция", "реакции", "реакций")}`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="analytics-activity-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="analytics-activity-heading"
                className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
              >
                Активность по неделям
              </h2>
              <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
                Заявки + комментарии + реакции, недели с понедельника
              </p>
            </div>
            <div className="text-right">
              <p className="text-[20px] font-semibold leading-6 tabular-nums tracking-[-0.02em] text-ink">
                {weeklyTotals.total}
              </p>
              <p className="text-[11.5px] text-faint">действий за 8 недель</p>
            </div>
          </div>

          <div className="mt-4">
            <ActivityChart points={weekly} />
          </div>

          <div className="mt-4 grid gap-2.5 border-t border-line pt-4 sm:grid-cols-3">
            <div className="rounded-[10px] border border-line bg-subtle/50 px-3 py-2">
              <p className="text-[11.5px] text-faint">Лучшая неделя</p>
              <p className="mt-0.5 text-[13px] font-medium text-ink">
                {bestWeek && bestWeek.total > 0
                  ? `${bestWeek.rangeLabel} · ${bestWeek.total}`
                  : "Пока нет активности"}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-subtle/50 px-3 py-2">
              <p className="text-[11.5px] text-faint">Заявки за 8 недель</p>
              <p className="mt-0.5 text-[13px] font-medium tabular-nums text-ink">
                {weeklyTotals.registrations}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-subtle/50 px-3 py-2">
              <p className="text-[11.5px] text-faint">Обсуждения за 8 недель</p>
              <p className="mt-0.5 text-[13px] font-medium tabular-nums text-ink">
                {weeklyTotals.comments + weeklyTotals.reactions}
              </p>
            </div>
          </div>
        </section>

        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="analytics-status-heading">
          <div>
            <h2
              id="analytics-status-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Статусы ивентов
            </h2>
            <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
              Распределение {scopedEvents.length}{" "}
              {pluralize(scopedEvents.length, "ивента", "ивентов", "ивентов")} в вашей области
            </p>
          </div>

          <div className="mt-4 space-y-3.5">
            {statusBreakdown.map((datum) => (
              <div key={datum.status}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="inline-flex items-center gap-2 text-ink">
                    <span
                      className="h-2 w-2 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_BAR_COLOR[datum.status] }}
                      aria-hidden
                    />
                    {STATUS_LABELS[datum.status]}
                  </span>
                  <span className="tabular-nums text-muted">
                    <span className="font-semibold text-ink">{datum.count}</span>
                    {scopedEvents.length > 0 ? (
                      <span className="ml-1.5 text-[11.5px] text-faint">
                        {Math.round(datum.share * 100)}%
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.round(datum.share * 100)}%`,
                      backgroundColor: STATUS_BAR_COLOR[datum.status],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-ink">Реакции</h3>
              <span className="inline-flex items-center gap-1 text-[12px] text-faint">
                <SmilePlus className="h-3.5 w-3.5" aria-hidden />
                {reactionsTotal} всего
              </span>
            </div>
            {reactionsTotal === 0 ? (
              <p className="mt-2 text-[12.5px] text-faint">
                Пока никто не ставил реакции в доступных вам ивентах.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {reactions.map((item) => {
                  const share = reactionsTotal > 0 ? item.count / reactionsTotal : 0;
                  return (
                    <div
                      key={item.type}
                      className="rounded-[10px] border border-line bg-subtle/50 px-1.5 py-2 text-center"
                      title={`${REACTIONS[item.type].label}: ${item.count}`}
                    >
                      <span className="block text-[16px] leading-5" aria-hidden>
                        {REACTIONS[item.type].emoji}
                      </span>
                      <span className="mt-1 block text-[13px] font-semibold tabular-nums text-ink">
                        {item.count}
                      </span>
                      <span className="block text-[10.5px] tabular-nums text-faint">
                        {Math.round(share * 100)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="card min-w-0 overflow-hidden" aria-labelledby="analytics-top-heading">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <div>
              <h2
                id="analytics-top-heading"
                className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
              >
                Самые вовлекающие ивенты
              </h2>
              <p className="mt-0.5 text-[12.5px] text-faint">
                Сумма заявок, комментариев и реакций
              </p>
            </div>
            <TrendingUp className="h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
          </div>

          {topEvents.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="Активности пока нет"
              description="Когда появятся заявки, комментарии или реакции, здесь появятся самые обсуждаемые ивенты."
              compact
              className="m-4 border-0"
            />
          ) : (
            <ol className="divide-y divide-line">
              {topEvents.map((event, index) => {
                const entry = engagement.get(event.id);
                const total = entry?.total ?? 0;
                return (
                  <li key={event.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-subtle text-[12px] font-semibold tabular-nums text-muted">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/events?event=${event.id}`}
                          className="block truncate text-[13.5px] font-medium text-ink transition-colors hover:text-accent"
                        >
                          {event.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-faint">
                          <span>{getCategoryName(state, event.categoryId)}</span>
                          <span aria-hidden>·</span>
                          <span className="inline-flex items-center gap-1">
                            <ClipboardList className="h-3 w-3" aria-hidden />
                            {entry?.registrations ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" aria-hidden />
                            {entry?.comments ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <SmilePlus className="h-3 w-3" aria-hidden />
                            {entry?.reactions ?? 0}
                          </span>
                          <Badge tone="outline" className="hidden sm:inline-flex">
                            {STATUS_LABELS[event.status]}
                          </Badge>
                        </div>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${Math.max(4, Math.round((total / maxTopTotal) * 100))}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-shrink-0 items-center gap-1.5">
                        <span className="text-[15px] font-semibold tabular-nums text-ink">{total}</span>
                        <ChevronRight className="h-4 w-4 text-faint" aria-hidden />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="analytics-insights-heading">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="analytics-insights-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Что видно из данных
            </h2>
            <StatusBadge status="PUBLISHED" className="hidden sm:inline-flex" />
          </div>
          <p className="mt-0.5 text-[12.5px] text-faint">Короткие наблюдения по текущему состоянию</p>

          <ul className="mt-4 space-y-3 text-[13px] leading-5 text-muted">
            <li className="flex items-start gap-2.5">
              <ChartColumn className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
              <span>
                Опубликовано{" "}
                <span className="font-semibold text-ink">{publishedCount}</span> из{" "}
                <span className="font-semibold text-ink">{scopedEvents.length}</span> доступных
                ивентов
                {scopedEvents.length > 0
                  ? ` — ${Math.round((publishedCount / scopedEvents.length) * 100)}% афиши уже открыто.`
                  : "."}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ClipboardList className="mt-0.5 h-4 w-4 flex-shrink-0 text-info" aria-hidden />
              <span>
                Средняя заполняемость:{" "}
                <span className="font-semibold text-ink">
                  {(() => {
                    const withLimits = metricEvents.filter(
                      (event) => event.registrationEnabled && event.registrationLimit !== null,
                    );
                    if (withLimits.length === 0) return "нет лимитов";
                    const totalSeats = withLimits.reduce(
                      (sum, event) => sum + (event.registrationLimit ?? 0),
                      0,
                    );
                    const taken = withLimits.reduce(
                      (sum, event) => sum + (engagement.get(event.id)?.registrations ?? 0),
                      0,
                    );
                    return totalSeats > 0 ? `${Math.round((taken / totalSeats) * 100)}%` : "0%";
                  })()}
                </span>{" "}
                на ивентах с лимитом участников.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" aria-hidden />
              <span>
                {topEvents[0]
                  ? `Чаще всего обсуждают «${truncate(topEvents[0].title, 44)}»: ${engagement.get(topEvents[0].id)?.total ?? 0} ${pluralize(engagement.get(topEvents[0].id)?.total ?? 0, "действие", "действия", "действий")} участников.`
                  : "Пока нет ивентов с заявками или обсуждениями — активность появится после первых регистраций."}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
              <span>
                Сводка считается по демо-состоянию в браузере и на сервере приложения. В продакшене
                эти же метрики будут строиться SQL-запросами к PostgreSQL.
              </span>
            </li>
          </ul>
        </section>
      </div>

      <section className="card min-w-0 overflow-hidden" aria-labelledby="analytics-categories-heading">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2
              id="analytics-categories-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Категории
            </h2>
            <p className="mt-0.5 text-[12.5px] text-faint">
              Ивенты, заявки и обсуждения по направлениям сообщества
            </p>
          </div>
        </div>

        <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <caption className="sr-only">
              Сводка по категориям: количество ивентов, заявок, комментариев, реакций и общая
              активность
            </caption>
            <thead className="bg-subtle/60 text-[11.5px] uppercase tracking-[0.06em] text-faint">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                  Категория
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Ивенты
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  В афише
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Заявки
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Комментарии
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Реакции
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                  Активность
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categoryRows.map((row) => (
                <tr key={row.category.id} className="transition-colors hover:bg-hover/40">
                  <th scope="row" className="max-w-[260px] px-4 py-3 text-left sm:px-5">
                    <Link
                      href={`/events?category=${row.category.id}`}
                      className="block truncate font-medium text-ink transition-colors hover:text-accent"
                    >
                      {row.category.name}
                    </Link>
                    {row.category.description ? (
                      <span className="mt-0.5 block truncate text-[12px] font-normal text-faint">
                        {row.category.description}
                      </span>
                    ) : null}
                  </th>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">{row.events}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{row.published}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{row.registrations}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{row.comments}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{row.reactions}</td>
                  <td className="px-3 py-3 sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-full min-w-[70px] max-w-[150px] overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{
                            width: `${row.total === 0 ? 0 : Math.max(5, Math.round((row.total / maxCategoryTotal) * 100))}%`,
                          }}
                        />
                      </div>
                      <span className="w-7 text-right text-[12.5px] font-semibold tabular-nums text-ink">
                        {row.total}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AnalyticsView() {
  const { state } = useDemo();
  if (!state) return null;
  return <AnalyticsContent state={state} />;
}
