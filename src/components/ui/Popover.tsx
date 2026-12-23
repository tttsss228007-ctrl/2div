"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { clsx } from "clsx";

export interface PopoverTriggerArgs {
  open: boolean;
  toggle: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
  id: string;
}

export interface PopoverProps {
  trigger: (args: PopoverTriggerArgs) => ReactNode;
  children: (args: { close: () => void }) => ReactNode;
  align?: "left" | "right";
  className?: string;
  panelClassName?: string;
  label?: string;
}

export function Popover({
  trigger,
  children,
  align = "right",
  className,
  panelClassName,
  label,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const container = containerRef.current;
      if (container && event.target instanceof Node && !container.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={clsx("relative", className)}>
      {trigger({ open, toggle, buttonRef, id: panelId })}
      {open ? (
        <div
          id={panelId}
          aria-label={label}
          className={clsx(
            "absolute top-full z-50 mt-2 overflow-hidden rounded-[14px] border border-line bg-panel shadow-[var(--shadow-panel)] animate-scale-in",
            align === "right" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          {children({ close })}
        </div>
      ) : null}
    </div>
  );
}
