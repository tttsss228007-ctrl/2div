"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { clsx } from "clsx";
import { X } from "lucide-react";
import { useDialogBehavior } from "@/components/ui/useDialog";

export type DrawerWidth = "md" | "lg" | "xl";

const WIDTH_CLASSES: Record<DrawerWidth, string> = {
  md: "sm:max-w-[480px]",
  lg: "sm:max-w-[660px]",
  xl: "sm:max-w-[840px]",
};

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  headerExtra?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: DrawerWidth;
  bodyClassName?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  headerExtra,
  children,
  footer,
  width = "md",
  bodyClassName,
}: DrawerProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useDialogBehavior(open, onClose, panelRef);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-[var(--overlay)] backdrop-blur-[2px] animate-fade-in"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={clsx(
          "absolute inset-y-0 right-0 flex h-full w-full flex-col border-l border-line bg-panel shadow-[var(--shadow-panel)] outline-none animate-slide-in-right",
          WIDTH_CLASSES[width],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="text-[16px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                {title}
              </h2>
              {headerExtra}
            </div>
            {description ? (
              <div id={descriptionId} className="mt-0.5 text-[13px] leading-5 text-muted">
                {description}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1.5 -mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-hover hover:text-ink"
            aria-label="Закрыть панель"
          >
            <X className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </div>
        <div className={clsx("scrollbar-slim flex-1 overflow-y-auto", bodyClassName)}>{children}</div>
        {footer ? <div className="border-t border-line bg-panel px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
