"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { canReactOrComment } from "@/demo/permissions";
import { getActiveUser, getReactionSummary } from "@/shared/selectors";
import { REACTIONS, REACTION_TYPES } from "@/shared/constants";
import type { DemoEvent, ReactionType } from "@/demo/types";

export function ReactionBar({ event }: { event: DemoEvent }) {
  const { state, run } = useDemo();
  const [pending, setPending] = useState<ReactionType | null>(null);
  if (!state) return null;
  const user = getActiveUser(state);
  const summary = getReactionSummary(state, event.id, user.id);
  const allowed = canReactOrComment(user, event);
  const disabledReason = allowed
    ? undefined
    : event.status === "ARCHIVED"
      ? "Ивент в архиве — реакции недоступны"
      : "Реакции недоступны";

  const handleClick = async (type: ReactionType) => {
    if (!allowed || pending) return;
    setPending(type);
    await run({ type: "SET_REACTION", eventId: event.id, reaction: type });
    setPending(null);
  };

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Реакции на ивент">
      {REACTION_TYPES.map((type) => {
        const meta = REACTIONS[type];
        const count = summary.counts[type];
        const active = summary.mine === type;
        return (
          <button
            key={type}
            type="button"
            aria-pressed={active}
            disabled={!allowed || pending !== null}
            title={
              disabledReason ??
              (active ? `${meta.label}: нажмите, чтобы убрать` : `${meta.label}: поставить реакцию`)
            }
            onClick={() => void handleClick(type)}
            className={clsx(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium transition-colors",
              active
                ? "border-accent bg-accent-soft text-ink"
                : "border-line bg-elevated text-muted hover:border-line-strong hover:text-ink",
              (!allowed || pending !== null) && "opacity-60",
            )}
          >
            <span aria-hidden className="text-[15px] leading-none">
              {meta.emoji}
            </span>
            <span className={clsx("tabular-nums", count === 0 && "text-faint")}>{count}</span>
            <span className="sr-only">
              {meta.label}
              {active ? " — выбрано вами" : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}
