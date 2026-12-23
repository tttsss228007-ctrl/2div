"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LayoutGrid,
  Plus,
  Rows3,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Form";
import { EventCard, type EventsViewMode } from "@/components/events/EventCard";
import { RegistrationModal } from "@/components/events/RegistrationModal";
import { CommentsDrawer } from "@/components/events/CommentsDrawer";
import { ApplicationsDrawer } from "@/components/events/ApplicationsDrawer";
import { hasAnyCreatePermission, visibleEventsFor } from "@/demo/permissions";
import {
  SCOPE_LABELS,
  SORT_LABELS,
  filterAndSortEvents,
  matchesEventFilters,
  type EventScope,
  type EventSort,
} from "@/shared/eventFilters";
import { STATUS_LABELS } from "@/shared/constants";
import { getActiveUser } from "@/shared/selectors";
import { pluralize } from "@/shared/format";
import type { Category, EventStatus } from "@/demo/types";

const EMPTY_CATEGORIES: Category[] = [];

export function EventsView() {
  const { state } = useDemo();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventParam = searchParams.get("event");
  const categoryParam = searchParams.get("category");
  const searchId = useId();

  const categories = state ? state.categories : EMPTY_CATEGORIES;

  const [expandedId, setExpandedId] = useState<string | null>(() => eventParam);
  const [categoryId, setCategoryId] = useState<string>(() =>
    eventParam ? "ALL" : categoryParam ?? "ALL",
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"ALL" | EventStatus>("ALL");
  const [scope, setScope] = useState<EventScope>("ALL");
  const [sort, setSort] = useState<EventSort>("UPCOMING");
  const [view, setView] = useState<EventsViewMode>("feed");

  const [registrationEventId, setRegistrationEventId] = useState<string | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<{
    eventId: string;
    focusComposer: boolean;
  } | null>(null);
  const [applicationsEventId, setApplicationsEventId] = useState<string | null>(null);

  const expandedRef = useRef<string | null>(expandedId);

  const commitUrl = (nextEvent: string | null, nextCategory: string) => {
    const params = new URLSearchParams();
    if (nextEvent) params.set("event", nextEvent);
    else if (nextCategory !== "ALL") params.set("category", nextCategory);
    const queryString = params.toString();
    router.replace(queryString ? `/events?${queryString}` : "/events", { scroll: false });
  };

  // URL params are the source of truth for deep links (sidebar categories, search, notifications).
  useEffect(() => {
    if (eventParam) {
      if (expandedRef.current !== eventParam) {
        // Внешний переход к ивенту: сбрасываем локальные фильтры, чтобы карточка точно была видна.
        setQuery("");
        setStatus("ALL");
        setScope("ALL");
      }
      setCategoryId("ALL");
      expandedRef.current = eventParam;
      setExpandedId(eventParam);
      return;
    }
    expandedRef.current = null;
    setExpandedId(null);
    const validCategory =
      categoryParam && categories.some((category) => category.id === categoryParam)
        ? categoryParam
        : "ALL";
    setCategoryId(validCategory);
  }, [eventParam, categoryParam, categories]);

  const visible = useMemo(() => {
    if (!state) return [];
    return visibleEventsFor(state, getActiveUser(state));
  }, [state]);

  const filterState = useMemo(
    () => ({ query, categoryId, status, scope }),
    [query, categoryId, status, scope],
  );

  const filtered = useMemo(
    () => filterAndSortEvents(visible, filterState, sort),
    [visible, filterState, sort],
  );

  const expandedVisibleId =
    expandedId && filtered.some((event) => event.id === expandedId) ? expandedId : null;

  useEffect(() => {
    if (!expandedVisibleId) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`event-card-${expandedVisibleId}`)
        ?.scrollIntoView({ block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [expandedVisibleId]);

  if (!state) return null;

  const user = getActiveUser(state);
  const canCreate = hasAnyCreatePermission(user, state.categories);
  const activeCategory = state.categories.find((category) => category.id === categoryId) ?? null;
  const activeCategoryValid = categoryId === "ALL" || Boolean(activeCategory);
  const effectiveCategoryId = activeCategoryValid ? categoryId : "ALL";

  const filterBase = { query, categoryId: "ALL", status, scope } as const;
  const categoryCounts = new Map<string, number>();
  let allCount = 0;
  for (const event of visible) {
    if (!matchesEventFilters(event, filterBase)) continue;
    allCount += 1;
    categoryCounts.set(event.categoryId, (categoryCounts.get(event.categoryId) ?? 0) + 1);
  }

  const hasActiveFilters =
    query.trim() !== "" ||
    effectiveCategoryId !== "ALL" ||
    status !== "ALL" ||
    scope !== "ALL" ||
    sort !== "UPCOMING";

  const collapseWithoutFilters = () => {
    expandedRef.current = null;
    setExpandedId(null);
    commitUrl(null, categoryId);
  };

  const handleToggle = (eventId: string) => {
    if (expandedRef.current === eventId) {
      collapseWithoutFilters();
      return;
    }
    // Один раскрытый ивент: при открытии нового предыдущий автоматически сворачивается.
    if (categoryId !== "ALL") {
      setCategoryId("ALL");
      expandedRef.current = eventId;
      setExpandedId(eventId);
      commitUrl(eventId, "ALL");
      return;
    }
    expandedRef.current = eventId;
    setExpandedId(eventId);
    commitUrl(eventId, "ALL");
  };

  const handleCategory = (nextCategory: string) => {
    const valid =
      nextCategory !== "ALL" && state.categories.some((category) => category.id === nextCategory)
        ? nextCategory
        : "ALL";
    expandedRef.current = null;
    setExpandedId(null);
    setCategoryId(valid);
    commitUrl(null, valid);
  };

  const applyLocalFilter = (patch: {
    query?: string;
    status?: "ALL" | EventStatus;
    scope?: EventScope;
    sort?: EventSort;
  }) => {
    const nextQuery = patch.query ?? query;
    const nextStatus = patch.status ?? status;
    const nextScope = patch.scope ?? scope;

    if (expandedRef.current) {
      const target = visible.find((event) => event.id === expandedRef.current);
      const stillMatches =
        target &&
        matchesEventFilters(target, {
          query: nextQuery,
          categoryId: effectiveCategoryId,
          status: nextStatus,
          scope: nextScope,
        });
      if (!stillMatches) {
        expandedRef.current = null;
        setExpandedId(null);
        commitUrl(null, categoryId);
      }
    }

    if (patch.query !== undefined) setQuery(patch.query);
    if (patch.status !== undefined) setStatus(patch.status);
    if (patch.scope !== undefined) setScope(patch.scope);
    if (patch.sort !== undefined) setSort(patch.sort);
  };

  const resetFilters = () => {
    expandedRef.current = null;
    setExpandedId(null);
    setQuery("");
    setStatus("ALL");
    setScope("ALL");
    setSort("UPCOMING");
    setCategoryId("ALL");
    commitUrl(null, "ALL");
  };

  const registrationEvent = state.events.find((event) => event.id === registrationEventId) ?? null;
  const commentsEvent = commentsTarget
    ? state.events.find((event) => event.id === commentsTarget.eventId) ?? null
    : null;
  const applicationsEvent =
    state.events.find((event) => event.id === applicationsEventId) ?? null;

  const totalVisible = visible.length;
  const shownCount = filtered.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            Афиша сообщества
          </p>
          <h1 className="mt-1 text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
            Ивенты
          </h1>
          <p className="mt-1 max-w-[620px] text-[13.5px] leading-5 text-muted">
            Турниры, кооп-вечера, конкурсы и встречи 2DIV. Нажмите на карточку — подробности,
            регистрация, реакции и комментарии раскроются прямо в ленте.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center rounded-ctl border border-line bg-elevated p-0.5"
            role="group"
            aria-label="Вид списка ивентов"
          >
            <button
              type="button"
              aria-pressed={view === "feed"}
              onClick={() => setView("feed")}
              className={clsx(
                "inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors",
                view === "feed"
                  ? "bg-subtle text-ink"
                  : "text-muted hover:text-ink",
              )}
            >
              <Rows3 className="h-3.5 w-3.5" aria-hidden />
              Лента
            </button>
            <button
              type="button"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
              className={clsx(
                "inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors",
                view === "grid"
                  ? "bg-subtle text-ink"
                  : "text-muted hover:text-ink",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
              Сетка
            </button>
          </div>

          {canCreate ? (
            <Link href="/events/new" className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" aria-hidden />
              Создать ивент
            </Link>
          ) : null}
        </div>
      </div>

      <div className="scrollbar-slim -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Категории ивентов">
        <button
          type="button"
          aria-pressed={effectiveCategoryId === "ALL"}
          onClick={() => handleCategory("ALL")}
          className={clsx(
            "inline-flex h-8 flex-shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
            effectiveCategoryId === "ALL"
              ? "border-accent/45 bg-accent-soft text-ink"
              : "border-line bg-panel text-muted hover:border-line-strong hover:text-ink",
          )}
        >
          Все
          <span
            className={clsx(
              "text-[11.5px] tabular-nums",
              effectiveCategoryId === "ALL" ? "text-accent" : "text-faint",
            )}
          >
            {allCount}
          </span>
        </button>
        {state.categories.map((category) => {
          const active = effectiveCategoryId === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleCategory(category.id)}
              className={clsx(
                "inline-flex h-8 flex-shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
                active
                  ? "border-accent/45 bg-accent-soft text-ink"
                  : "border-line bg-panel text-muted hover:border-line-strong hover:text-ink",
              )}
            >
              {category.name}
              <span
                className={clsx(
                  "text-[11.5px] tabular-nums",
                  active ? "text-accent" : "text-faint",
                )}
              >
                {categoryCounts.get(category.id) ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="card p-3 sm:p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(210px,1.35fr)_repeat(4,minmax(128px,1fr))]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <label htmlFor={searchId} className="sr-only">
              Поиск по ивентам
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
              aria-hidden
            />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(changeEvent) => applyLocalFilter({ query: changeEvent.target.value })}
              placeholder="Поиск по названию или описанию…"
              className="h-[38px] pl-9 pr-9"
            />
            {query ? (
              <button
                type="button"
                onClick={() => applyLocalFilter({ query: "" })}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
                aria-label="Очистить поиск"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>

          <Select
            aria-label="Фильтр по категории"
            value={effectiveCategoryId}
            onChange={(changeEvent) => handleCategory(changeEvent.target.value)}
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
          >
            <option value="ALL">Все категории</option>
            {state.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Фильтр по статусу"
            value={status}
            onChange={(changeEvent) =>
              applyLocalFilter({ status: changeEvent.target.value as "ALL" | EventStatus })
            }
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
          >
            <option value="ALL">Все статусы</option>
            {(Object.keys(STATUS_LABELS) as EventStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Фильтр по времени"
            value={scope}
            onChange={(changeEvent) =>
              applyLocalFilter({ scope: changeEvent.target.value as EventScope })
            }
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
          >
            {(Object.keys(SCOPE_LABELS) as EventScope[]).map((value) => (
              <option key={value} value={value}>
                {SCOPE_LABELS[value]}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Сортировка ивентов"
            value={sort}
            onChange={(changeEvent) =>
              applyLocalFilter({ sort: changeEvent.target.value as EventSort })
            }
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
          >
            {(Object.keys(SORT_LABELS) as EventSort[]).map((value) => (
              <option key={value} value={value}>
                {SORT_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12.5px] text-muted">
          <p>
            Показано{" "}
            <span className="font-semibold text-ink">{shownCount}</span> из{" "}
            <span className="font-semibold text-ink">{totalVisible}</span>{" "}
            {pluralize(totalVisible, "ивента", "ивентов", "ивентов")}
            {activeCategory ? (
              <>
                {" "}
                · категория «<span className="text-ink">{activeCategory.name}</span>»
              </>
            ) : null}
          </p>
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" leftIcon={<X className="h-3.5 w-3.5" aria-hidden />} onClick={resetFilters}>
              Сбросить фильтры
            </Button>
          ) : (
            <span className="text-faint">
              {view === "grid" ? "Сетка: раскрытая карточка занимает всю строку" : "Нажмите на карточку, чтобы раскрыть детали"}
            </span>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={hasActiveFilters ? "Ничего не найдено" : "Ивентов пока нет"}
          description={
            hasActiveFilters
              ? "Попробуйте изменить запрос или снять часть фильтров — возможно, ивент скрыт категорией или статусом."
              : canCreate
                ? "Создайте первый ивент сообщества: выберите категорию, заполните описание и настройте регистрацию."
                : "Скоро здесь появятся новые ивенты. Следите за уведомлениями."
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Сбросить фильтры
              </Button>
            ) : canCreate ? (
              <Link href="/events/new" className={buttonClasses("primary", "md")}>
                <Plus className="h-4 w-4" aria-hidden />
                Создать ивент
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div
          className={clsx(
            "grid gap-3.5",
            view === "grid" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
          )}
        >
          {filtered.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              view={view}
              expanded={expandedVisibleId === event.id}
              onToggle={handleToggle}
              onOpenRegistration={(eventId) => setRegistrationEventId(eventId)}
              onOpenComments={(eventId, focusComposer = false) =>
                setCommentsTarget({ eventId, focusComposer })
              }
              onOpenApplications={(eventId) => setApplicationsEventId(eventId)}
            />
          ))}
        </div>
      )}

      {registrationEvent ? (
        <RegistrationModal
          key={registrationEvent.id}
          event={registrationEvent}
          onClose={() => setRegistrationEventId(null)}
        />
      ) : null}

      {commentsTarget && commentsEvent ? (
        <CommentsDrawer
          key={`${commentsEvent.id}-${commentsTarget.focusComposer ? "compose" : "view"}`}
          event={commentsEvent}
          focusComposer={commentsTarget.focusComposer}
          onClose={() => setCommentsTarget(null)}
        />
      ) : null}

      {applicationsEvent ? (
        <ApplicationsDrawer
          key={applicationsEvent.id}
          event={applicationsEvent}
          onClose={() => setApplicationsEventId(null)}
        />
      ) : null}
    </div>
  );
}
