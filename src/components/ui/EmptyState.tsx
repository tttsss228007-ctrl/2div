import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center rounded-[14px] border border-dashed border-line-strong bg-panel/50 px-6 text-center",
        compact ? "py-7" : "py-12",
        className,
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-muted">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 text-[15px] font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-[420px] text-[13.5px] leading-5 text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
