"use client";

import { clsx } from "clsx";
import { CalendarDays, Check } from "lucide-react";
import { COVERS } from "@/shared/constants";

export function CoverPicker({
  value,
  onChange,
  disabled = false,
  error,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  return (
    <div>
      <div className="mb-1.5">
        <p className="text-[13px] font-medium leading-5 text-ink">Обложка</p>
        <p className="mt-0.5 text-[12.5px] leading-4 text-faint">
          Локальная демо-иллюстрация. Загрузка файлов появится позже — выберите один из готовых
          вариантов или оставьте карточку без обложки.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Обложка ивента"
        aria-invalid={error ? true : undefined}
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
      >
        <label
          className={clsx(
            "relative block cursor-pointer overflow-hidden rounded-[12px] border bg-elevated transition-all focus-within:ring-2 focus-within:ring-accent/50",
            value === null
              ? "border-accent shadow-[0_0_0_2px_var(--accent-soft)]"
              : "border-line hover:border-line-strong",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <input
            type="radio"
            name="event-cover"
            value="none"
            className="sr-only"
            checked={value === null}
            disabled={disabled}
            onChange={() => onChange(null)}
          />
          <span className="flex h-[92px] w-full items-center justify-center bg-subtle text-faint">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <span className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
            <span className="truncate text-[12.5px] font-medium text-ink">Без обложки</span>
            {value === null ? (
              <Check className="h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
            ) : null}
          </span>
        </label>

        {COVERS.map((cover) => {
          const selected = value === cover.src;
          return (
            <label
              key={cover.id}
              className={clsx(
                "relative block cursor-pointer overflow-hidden rounded-[12px] border bg-elevated transition-all focus-within:ring-2 focus-within:ring-accent/50",
                selected
                  ? "border-accent shadow-[0_0_0_2px_var(--accent-soft)]"
                  : "border-line hover:border-line-strong",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name="event-cover"
                value={cover.id}
                className="sr-only"
                checked={selected}
                disabled={disabled}
                onChange={() => onChange(cover.src)}
              />
              <span className="block h-[92px] w-full overflow-hidden bg-subtle">
                <img
                  src={cover.src}
                  alt=""
                  className="h-full w-full object-cover"
                  draggable={false}
                />
              </span>
              <span className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
                <span className="truncate text-[12.5px] font-medium text-ink">{cover.label}</span>
                {selected ? (
                  <Check className="h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
                ) : null}
              </span>
            </label>
          );
        })}
      </div>

      {error ? (
        <p className="mt-1.5 text-[12.5px] leading-4 text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
