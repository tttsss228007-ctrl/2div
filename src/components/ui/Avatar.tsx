import { clsx } from "clsx";
import { getInitials } from "@/shared/format";

const SIZES = {
  xs: { box: 24, font: 10 },
  sm: { box: 28, font: 11 },
  md: { box: 34, font: 12 },
  lg: { box: 40, font: 14 },
  xl: { box: 64, font: 22 },
} as const;

export type AvatarSize = keyof typeof SIZES;

export function Avatar({
  name,
  color,
  size = "md",
  className,
  decorative = true,
}: {
  name: string;
  color: string;
  size?: AvatarSize;
  className?: string;
  decorative?: boolean;
}) {
  const dims = SIZES[size];
  return (
    <span
      className={clsx(
        "inline-flex flex-shrink-0 select-none items-center justify-center rounded-full font-semibold leading-none tracking-tight text-[#0b0d10]",
        className,
      )}
      style={{
        width: dims.box,
        height: dims.box,
        fontSize: dims.font,
        backgroundColor: color,
      }}
      aria-hidden={decorative || undefined}
      title={decorative ? undefined : name}
    >
      {getInitials(name)}
    </span>
  );
}
