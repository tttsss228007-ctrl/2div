"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Form";
import { AUDIT_ACTION_LABELS } from "@/shared/constants";
import { formatRelativeTime, formatTimestamp, pluralize } from "@/shared/format";
import type { AuditEntry, AuditResult, DemoState } from "@/demo/types";

const ENTITY_LABELS: Record<AuditEntry["entityType"], string> = {
  EVENT: "Ивент",
  REGISTRATION: "Заявка",
  COMMENT: "Комментарий",
  REACTION: "Реакция",
  USER: "Пользователь",
  CATEGORY: "Категория",
  SETTINGS: "Настройки",
  AUTH: "Доступ",
};

const FIELD_LABELS: Record<string, string> = {
  status: "Статус",
  role: "Роль",
  moderationState: "Модерация",
  bio: "Биография",
  notificationsEnabled: "Уведомления",
  title: "Название",
  description: "Описание",
  categoryId: "Категория",
  date: "Дата",
  time: "Время",
  registrationLimit: "Лимит участников",
  registrationEnabled: "Регистрация",
  image: "Обложка",
  communityName: "Название сообщества",
  timezone: "Часовой пояс",
  discordGuildId: "ID сервера Discord",
  discordAllowedRoles: "Роли Discord",
  discordBackgroundCheckEnabled: "Фоновая проверка",
  discordCheckIntervalMinutes: "Интервал проверки",
  discordMaxRetries: "Количество повторов",
  discordRetryDelayMs: "Задержка повтора",
};

const PAGE_SIZE = 20;

function ResultBadge({ result }: { result: AuditResult }) {
  if (result === "SUCCESS") return <Badge tone="accent">Успешно</Badge>;
  if (result === "DENIED") return <Badge tone="danger">Отказано</Badge>;
  return <Badge tone="warn">Ошибка</Badge>;
}

export function AuditTab({ state }: { state: DemoState }) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("ALL");
  const [result, setResult] = useState<"ALL" | AuditResult>("ALL");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...state.auditLog].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [state.auditLog],
  );

  const actionOptions = useMemo(() => {
    const unique = Array.from(new Set(sorted.map((entry) => entry.action)));
    return unique
      .map((value) => ({
        value,
        label: AUDIT_ACTION_LABELS[value] ?? value,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }, [sorted]);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return sorted.filter((entry) => {
      if (action !== "ALL" && entry.action !== action) return false;
      if (result !== "ALL" && entry.result !== result) return false;
      if (tokens.length > 0) {
        const haystack = [
          entry.actorLabel,
          entry.entityLabel,
          entry.entityId ?? "",
          AUDIT_ACTION_LABELS[entry.action] ?? entry.action,
          entry.action,
          entry.details ?? "",
          ...entry.changes.map((change) => `${change.field} ${change.from} ${change.to}`),
        ]
          .join("\n")
          .toLowerCase();
        for (const token of tokens) {
          if (!haystack.includes(token)) return false;
        }
      }
      return true;
    });
  }, [action, query, result, sorted]);

  const hasFilters = query.trim() !== "" || action !== "ALL" || result !== "ALL";
  const visible = filtered.slice(0, visibleCount);

  const resetFilters = () => {
    setQuery("");
    setAction("ALL");
    setResult("ALL");
    setVisibleCount(PAGE_SIZE);
  };

  const deniedCount = sorted.filter((entry) => entry.result === "DENIED").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Журнал действий</h2>
          <p className="mt-0.5 max-w-[680px] text-[13px] leading-5 text-muted">
            Все значимые действия в сообществе: ивенты, заявки, комментарии, роли, категории и
            настройки. Журнал пополняется автоматически при каждом действии.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            Записей: {sorted.length}
          </Badge>
          {deniedCount > 0 ? <Badge tone="danger">Отказано в доступе: {deniedCount}</Badge> : null}
        </div>
      </div>

      <div className="card p-3 sm:p-4">
        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_160px]">
          <div className="relative">
            <label htmlFor="audit-search" className="sr-only">
              Поиск по журналу действий
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
              aria-hidden
            />
            <Input
              id="audit-search"
              type="search"
              value={query}
              placeholder="Поиск по действию, пользователю, объекту…"
              className="h-[38px] pl-9 pr-9"
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setVisibleCount(PAGE_SIZE);
                }}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
                aria-label="Очистить поиск"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>

          <Select
            aria-label="Фильтр по действию"
            value={action}
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
            onChange={(event) => {
              setAction(event.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="ALL">Все действия</option>
            {actionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Фильтр по результату"
            value={result}
            className="h-[38px] min-h-0 py-0 text-[13.5px]"
            onChange={(event) => {
              setResult(event.target.value as "ALL" | AuditResult);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="ALL">Все результаты</option>
            <option value="SUCCESS">Успешно</option>
            <option value="DENIED">Отказано</option>
            <option value="ERROR">Ошибка</option>
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12.5px] text-muted">
          <p>
            Найдено{" "}
            <span className="font-semibold text-ink">{filtered.length}</span> из{" "}
            <span className="font-semibold text-ink">{sorted.length}</span>{" "}
            {pluralize(sorted.length, "записи", "записей", "записей")}
          </p>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" aria-hidden />}
              onClick={resetFilters}
            >
              Сбросить фильтры
            </Button>
          ) : null}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={hasFilters ? "Записей не найдено" : "Журнал пока пуст"}
          description={
            hasFilters
              ? "Попробуйте изменить запрос или сбросить фильтры — возможно, запись была позже или с другим результатом."
              : "Совершите любое действие в сообществе, и оно появится в журнале."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Сбросить фильтры
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {visible.map((entry) => {
              const expanded = expandedId === entry.id;
              const actionLabel = AUDIT_ACTION_LABELS[entry.action] ?? entry.action;
              return (
                <li key={entry.id} data-audit-id={entry.id}>
                  <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                    <span
                      className={clsx(
                        "mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px]",
                        entry.result === "SUCCESS" && "bg-accent-soft text-accent",
                        entry.result === "DENIED" && "bg-danger-soft text-danger",
                        entry.result === "ERROR" && "bg-warn-soft text-warn",
                      )}
                    >
                      {entry.result === "SUCCESS" ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden />
                      ) : entry.result === "DENIED" ? (
                        <Ban className="h-4 w-4" aria-hidden />
                      ) : (
                        <AlertTriangle className="h-4 w-4" aria-hidden />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[13.5px] font-semibold text-ink">{actionLabel}</span>
                        <ResultBadge result={entry.result} />
                        <Badge tone="outline">{ENTITY_LABELS[entry.entityType]}</Badge>
                        <span className="text-[12px] text-faint" title={formatTimestamp(entry.createdAt)}>
                          {formatRelativeTime(entry.createdAt)} · {formatTimestamp(entry.createdAt)}
                        </span>
                      </div>

                      <p className="mt-1 text-[13px] leading-5 text-muted">
                        <span className="font-medium text-ink">{entry.actorLabel}</span>
                        {" · "}
                        <span>{entry.entityLabel}</span>
                        {entry.entityId ? (
                          <span className="text-faint"> ({entry.entityId})</span>
                        ) : null}
                      </p>
                      {entry.details ? (
                        <p className="mt-0.5 break-words text-[12.5px] leading-[18px] text-muted">
                          {entry.details}
                        </p>
                      ) : null}

                      {entry.changes.length > 0 ? (
                        <div className="mt-1.5">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            onClick={() => setExpandedId(expanded ? null : entry.id)}
                            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
                          >
                            <ChevronDown
                              className={clsx("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")}
                              aria-hidden
                            />
                            {expanded ? "Скрыть изменения" : "Показать изменения"} ({entry.changes.length})
                          </button>

                          {expanded ? (
                            <div className="scrollbar-slim mt-1.5 overflow-x-auto rounded-[10px] border border-line">
                              <table className="w-full min-w-[420px] text-left text-[12.5px]">
                                <thead className="bg-subtle/70 text-[11px] uppercase tracking-[0.06em] text-faint">
                                  <tr>
                                    <th scope="col" className="px-3 py-1.5 font-medium">
                                      Поле
                                    </th>
                                    <th scope="col" className="px-3 py-1.5 font-medium">
                                      Было
                                    </th>
                                    <th scope="col" className="px-3 py-1.5 font-medium">
                                      Стало
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                  {entry.changes.map((change, index) => (
                                    <tr key={`${change.field}-${index}`}>
                                      <th scope="row" className="px-3 py-1.5 font-medium text-ink">
                                        {FIELD_LABELS[change.field] ?? change.field}
                                      </th>
                                      <td className="px-3 py-1.5 text-muted">{change.from}</td>
                                      <td className="px-3 py-1.5 text-ink">{change.to}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {filtered.length > visible.length ? (
            <div className="flex flex-col items-center gap-2 border-t border-line px-4 py-3.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Показать ещё ({Math.min(PAGE_SIZE, filtered.length - visible.length)})
              </Button>
              <span className="text-[12px] text-faint">
                Показано {visible.length} из {filtered.length}
              </span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
