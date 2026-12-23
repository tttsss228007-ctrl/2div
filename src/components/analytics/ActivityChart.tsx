"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import type { WeeklyActivityPoint } from "@/shared/analytics";
import { pluralize } from "@/shared/format";

const HEIGHT = 224;
const PAD = { top: 16, right: 12, bottom: 28, left: 34 };

function shortWeekLabel(weekStart: string): string {
  const [, month, day] = weekStart.split("-");
  return `${day}.${month}`;
}

function niceMax(value: number): number {
  if (value <= 4) return 4;
  return Math.ceil(value / 4) * 4;
}

function buildLinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");
}

export function ActivityChart({ points }: { points: WeeklyActivityPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [selected, setSelected] = useState(Math.max(points.length - 1, 0));
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const update = () => {
      const next = Math.round(element.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const maxTotal = useMemo(
    () => points.reduce((max, point) => Math.max(max, point.total), 0),
    [points],
  );
  const yMax = niceMax(maxTotal);
  const activeIndex = Math.min(
    Math.max(hovered !== null ? hovered : selected, 0),
    Math.max(points.length - 1, 0),
  );
  const activePoint = points[activeIndex] ?? null;

  const compact = width < 480;
  const innerW = Math.max(width - PAD.left - PAD.right, 10);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const baseY = PAD.top + innerH;
  const count = points.length;

  const xAt = (index: number): number => {
    if (count <= 1) return PAD.left + innerW / 2;
    return PAD.left + (innerW * index) / (count - 1);
  };
  const yAt = (value: number): number => PAD.top + innerH * (1 - value / yMax);

  const coords = points.map((point, index) => ({ x: xAt(index), y: yAt(point.total) }));
  const linePath = buildLinePath(coords);
  const areaPath =
    coords.length > 0
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)} ${baseY} L${coords[0].x.toFixed(1)} ${baseY} Z`
      : "";

  const tickFractions = compact ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
  const ticks = tickFractions.map((fraction) => ({
    value: Math.round(yMax * fraction),
    y: yAt(yMax * fraction),
  }));

  const hitWidth = count > 1 ? innerW / (count - 1) : innerW;
  const activeCoord = coords[activeIndex];

  const moveSelection = (delta: number) => {
    if (count === 0) return;
    const next = Math.min(Math.max(activeIndex + delta, 0), count - 1);
    setHovered(null);
    setSelected(next);
  };

  return (
    <div>
      <div ref={wrapRef} className="relative w-full">
        {count > 0 ? (
          <svg
            width={width}
            height={HEIGHT}
            viewBox={`0 0 ${width} ${HEIGHT}`}
            role="img"
            aria-label={`График активности за ${count} ${pluralize(count, "неделю", "недели", "недель")}. Наведите на точку или используйте стрелки, чтобы увидеть детали недели.`}
            className="block max-w-full select-none overflow-visible"
          >
            {ticks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                  strokeDasharray={tick.value === 0 ? undefined : "3 4"}
                />
                <text
                  x={PAD.left - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="var(--faint)"
                  className="tabular-nums"
                >
                  {tick.value}
                </text>
              </g>
            ))}

            <path d={areaPath} fill="var(--accent)" opacity={0.1} />
            <path
              d={linePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {activeCoord ? (
              <line
                x1={activeCoord.x}
                x2={activeCoord.x}
                y1={PAD.top}
                y2={baseY}
                stroke="var(--line-strong)"
                strokeWidth={1}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            ) : null}

            {coords.map((coord, index) => {
              const isActive = index === activeIndex;
              return (
                <circle
                  key={points[index].weekStart}
                  cx={coord.x}
                  cy={coord.y}
                  r={isActive ? 4.5 : 2.5}
                  fill={isActive ? "var(--accent)" : "var(--panel)"}
                  stroke="var(--accent)"
                  strokeWidth={isActive ? 2 : 1.5}
                  pointerEvents="none"
                />
              );
            })}

            {points.map((point, index) => {
              const isActive = index === activeIndex;
              const showSmallLabel = !compact || index % 2 === 0 || index === count - 1 || isActive;
              return (
                <g key={`hit-${point.weekStart}`}>
                  <text
                    x={xAt(index)}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    fontSize={10.5}
                    fill={isActive ? "var(--ink)" : showSmallLabel ? "var(--faint)" : "transparent"}
                    className="tabular-nums"
                    pointerEvents="none"
                  >
                    {compact ? shortWeekLabel(point.weekStart) : point.label}
                  </text>
                  <rect
                    x={Math.max(PAD.left, xAt(index) - hitWidth / 2)}
                    y={PAD.top - 6}
                    width={hitWidth}
                    height={innerH + 16}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${point.rangeLabel}: всего ${point.total}, заявок ${point.registrations}, комментариев ${point.comments}, реакций ${point.reactions}`}
                    aria-pressed={selected === index}
                    className="cursor-pointer outline-none focus-visible:opacity-100 [&:focus-visible+*]:opacity-100"
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setSelected(index)}
                    onClick={() => setSelected(index)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        moveSelection(1);
                      } else if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        moveSelection(-1);
                      } else if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(index);
                      }
                    }}
                  />
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>

      {activePoint ? (
        <div
          className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[11px] border border-line bg-subtle/70 px-3.5 py-2.5"
          aria-live="polite"
        >
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-faint">
              Неделя {activePoint.rangeLabel}
            </p>
            <p className="mt-0.5 text-[14px] font-semibold text-ink">
              {activePoint.total}{" "}
              {pluralize(activePoint.total, "действие", "действия", "действий")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
              Заявки: <span className="font-semibold tabular-nums text-ink">{activePoint.registrations}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-info" aria-hidden />
              Комментарии: <span className="font-semibold tabular-nums text-ink">{activePoint.comments}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet" aria-hidden />
              Реакции: <span className="font-semibold tabular-nums text-ink">{activePoint.reactions}</span>
            </span>
          </div>
          <span className={clsx("ml-auto hidden text-[11.5px] text-faint lg:inline")}>
            Наведите или используйте ← →
          </span>
        </div>
      ) : null}

      <details className="group mt-2.5">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md px-1.5 py-1 text-[12.5px] font-medium text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
          <span className="text-faint transition-transform group-open:rotate-90" aria-hidden>
            ›
          </span>
          Таблица по неделям
        </summary>
        <div className="scrollbar-slim mt-2 overflow-x-auto rounded-[11px] border border-line">
          <table className="w-full min-w-[440px] text-left text-[12.5px]">
            <caption className="sr-only">
              Активность сообщества по неделям: заявки, комментарии и реакции
            </caption>
            <thead className="bg-subtle/70 text-[11.5px] uppercase tracking-[0.06em] text-faint">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Неделя
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Заявки
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Комментарии
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Реакции
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Всего
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((point, index) => (
                <tr
                  key={point.weekStart}
                  className={clsx(index === activeIndex && "bg-accent-soft/60")}
                >
                  <th scope="row" className="px-3 py-1.5 font-medium text-ink">
                    {point.rangeLabel}
                  </th>
                  <td className="px-3 py-1.5 text-right tabular-nums text-muted">{point.registrations}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-muted">{point.comments}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-muted">{point.reactions}</td>
                  <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-ink">{point.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
