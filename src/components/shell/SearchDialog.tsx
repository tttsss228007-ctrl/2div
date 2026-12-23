"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarSearch, Search } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Modal } from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Form";
import { Badge } from "@/components/ui/Badge";
import { ModerationBadge, StatusBadge } from "@/components/ui/StatusBadges";
import { EventCover } from "@/components/events/EventCover";
import { visibleEventsFor } from "@/demo/permissions";
import {
  findUser,
  getActiveUser,
  getCategoryName,
} from "@/shared/selectors";
import {
  formatEventDateShort,
  formatRelativeTime,
  truncate,
} from "@/shared/format";
import { STATUS_LABELS } from "@/shared/constants";
import type { DemoEvent, EventStatus } from "@/demo/types";

type ActivityWindow = "ALL" | "7" | "30";

const ACTIVITY_LABELS: Record<ActivityWindow, string> = {
  ALL: "За всё время",
  "7": "Активность за 7 дней",
  "30": "Активность за 30 дней",
};

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useDemo();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("ALL");
  const [status, setStatus] = useState<"ALL" | EventStatus>("ALL");
  const [authorId, setAuthorId] = useState("ALL");
  const [activity, setActivity] = useState<ActivityWindow>("ALL");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCategoryId("ALL");
    setStatus("ALL");
    setAuthorId("ALL");
    setActivity("ALL");
    setActiveIndex(0);
  }, [open]);

  const user = state ? getActiveUser(state) : null;

  const visible = useMemo(() => {
    if (!state) return [];
    return visibleEventsFor(state, getActiveUser(state));
  }, [state]);

  const authorOptions = useMemo(() => {
    if (!state) return [];
    const ids = new Set(visible.map((event) => event.authorId));
    return Array.from(ids)
      .map((id) => findUser(state, id))
      .filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, "ru"));
  }, [visible, state]);

  const results = useMemo(() => {
    const now = Date.now();
    const needle = query.trim().toLowerCase();
    const windowMs = activity === "ALL" ? null : Number(activity) * 86_400_000;

    const filtered = visible.filter((event) => {
      if (categoryId !== "ALL" && event.categoryId !== categoryId) return false;
      if (status !== "ALL" && event.status !== status) return false;
      if (authorId !== "ALL" && event.authorId !== authorId) return false;
      if (windowMs !== null && now - new Date(event.lastActivityAt).getTime() > windowMs) return false;
      if (needle) {
        const haystack = `${event.title}\n${event.description}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (needle) {
        const aTitle = a.title.toLowerCase().includes(needle) ? 1 : 0;
        const bTitle = b.title.toLowerCase().includes(needle) ? 1 : 0;
        if (aTitle !== bTitle) return bTitle - aTitle;
      }
      return new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime();
    });
  }, [visible, query, categoryId, status, authorId, activity]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, categoryId, status, authorId, activity]);

  useEffect(() => {
    if (activeIndex > results.length - 1) {
      setActiveIndex(results.length > 0 ? results.length - 1 : 0);
    }
  }, [results, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const active = results[activeIndex];
    if (!active) return;
    document.getElementById(`search-option-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results, open]);

  if (!state || !user) return null;

  const selectEvent = (event: DemoEvent) => {
    onClose();
    router.push(`/events?event=${event.id}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) selectEvent(target);
    }
  };

  const activeEvent = results[activeIndex];
  const hasFilters = categoryId !== "ALL" || status !== "ALL" || authorId !== "ALL" || activity !== "ALL" || query.trim() !== "";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Поиск по ивентам"
      description="Ищите по названию и описанию, уточняйте категорию, статус, автора и недавнюю активность."
      bodyClassName="px-0 py-0"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[12px] text-faint">
          <span className="hidden sm:inline">
            <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px]">↑</kbd>{" "}
            <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px]">↓</kbd>{" "}
            выбрать ·{" "}
            <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px]">Enter</kbd>{" "}
            открыть ·{" "}
            <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px]">Esc</kbd>{" "}
            закрыть
          </span>
          <span className="ml-auto">
            Найдено: <span className="font-medium text-muted">{results.length}</span>
          </span>
        </div>
      }
    >
      <div className="border-b border-line px-5 py-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
            aria-hidden
          />
          <Input
            data-autofocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Например, Valorant, квиз, турнир…"
            className="h-10 pl-9 text-[15px]"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-activedescendant={activeEvent ? `search-option-${activeEvent.id}` : undefined}
            aria-label="Поисковый запрос"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Select
            aria-label="Категория"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-9 min-h-0 py-0 text-[13px]"
          >
            <option value="ALL">Все категории</option>
            {state.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Статус"
            value={status}
            onChange={(event) => setStatus(event.target.value as "ALL" | EventStatus)}
            className="h-9 min-h-0 py-0 text-[13px]"
          >
            <option value="ALL">Все статусы</option>
            {(Object.keys(STATUS_LABELS) as EventStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Автор"
            value={authorId}
            onChange={(event) => setAuthorId(event.target.value)}
            className="h-9 min-h-0 py-0 text-[13px]"
          >
            <option value="ALL">Все авторы</option>
            {authorOptions.map((author) => (
              <option key={author.id} value={author.id}>
                {author.displayName}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Активность"
            value={activity}
            onChange={(event) => setActivity(event.target.value as ActivityWindow)}
            className="h-9 min-h-0 py-0 text-[13px]"
          >
            {(Object.keys(ACTIVITY_LABELS) as ActivityWindow[]).map((value) => (
              <option key={value} value={value}>
                {ACTIVITY_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>
        {hasFilters ? (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[12px] text-faint">
              Учитываются только ивенты, доступные вашей роли.
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategoryId("ALL");
                setStatus("ALL");
                setAuthorId("ALL");
                setActivity("ALL");
              }}
              className="rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              Сбросить всё
            </button>
          </div>
        ) : null}
      </div>

      <div id="search-results" role="listbox" aria-label="Результаты поиска" className="p-2">
        {results.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-muted">
              <CalendarSearch className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink">Ничего не нашлось</p>
            <p className="mt-1 max-w-[360px] text-[13px] leading-5 text-muted">
              Попробуйте изменить запрос или снять часть фильтров.
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategoryId("ALL");
                  setStatus("ALL");
                  setAuthorId("ALL");
                  setActivity("ALL");
                }}
                className="mt-3 rounded-md px-2 py-1 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                Сбросить фильтры
              </button>
            ) : null}
          </div>
        ) : (
          results.map((event, index) => {
            const author = findUser(state, event.authorId);
            const active = index === activeIndex;
            return (
              <button
                key={event.id}
                id={`search-option-${event.id}`}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectEvent(event)}
                className={clsx(
                  "flex w-full items-start gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors",
                  active ? "bg-subtle" : "hover:bg-hover",
                )}
              >
                <span className="hidden h-[52px] w-[84px] flex-shrink-0 overflow-hidden rounded-lg border border-line sm:block">
                  <EventCover src={event.image} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="outline">{getCategoryName(state, event.categoryId)}</Badge>
                    <StatusBadge status={event.status} />
                    {event.status === "DRAFT" ? (
                      <ModerationBadge state={event.moderationState} />
                    ) : null}
                  </span>
                  <span className="mt-1 block truncate text-[14px] font-semibold text-ink">
                    {event.title}
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-[18px] text-muted">
                    {truncate(event.description.replace(/\s+/g, " "), 110)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-faint">
                    <span>{formatEventDateShort(event.date, event.time)}</span>
                    <span>{author ? `${author.displayName} · @${author.username}` : "Автор неизвестен"}</span>
                    <span>Активность: {formatRelativeTime(event.lastActivityAt)}</span>
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
}
