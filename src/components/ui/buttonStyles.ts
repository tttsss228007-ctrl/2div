import { clsx } from "clsx";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "danger-ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-ctl border border-transparent font-medium transition-colors select-none disabled:opacity-50 disabled:cursor-not-allowed";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink border-accent hover:bg-accent-hover hover:border-accent-hover",
  secondary: "bg-elevated text-ink border-line hover:bg-hover hover:border-line-strong",
  outline: "bg-transparent text-ink border-line hover:bg-hover hover:border-line-strong",
  ghost: "bg-transparent text-muted hover:bg-hover hover:text-ink",
  danger: "bg-danger text-white border-danger hover:bg-danger-hover hover:border-danger-hover",
  "danger-ghost": "bg-transparent text-danger border-transparent hover:bg-danger-soft",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] leading-none",
  md: "h-9 px-3.5 text-sm leading-none",
  lg: "h-10 px-4 text-sm leading-none",
  icon: "h-9 w-9 p-0",
  "icon-sm": "h-8 w-8 p-0",
};

export function buttonClasses(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return clsx(BASE, VARIANTS[variant], SIZES[size], className);
}
