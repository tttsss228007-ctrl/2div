import { clsx } from "clsx";
import { CalendarDays } from "lucide-react";

export function EventCover({
  src,
  className,
  iconClassName,
  decorative = true,
}: {
  src: string | null;
  className?: string;
  iconClassName?: string;
  decorative?: boolean;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={decorative ? "" : "Обложка ивента"}
        className={clsx("h-full w-full object-cover", className)}
        loading="lazy"
        draggable={false}
      />
    );
  }
  return (
    <div
      className={clsx(
        "flex h-full w-full items-center justify-center bg-subtle text-faint",
        className,
      )}
      aria-hidden
    >
      <CalendarDays className={clsx("h-5 w-5", iconClassName)} />
    </div>
  );
}
