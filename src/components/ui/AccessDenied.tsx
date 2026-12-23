import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonClasses } from "@/components/ui/buttonStyles";

export function AccessDenied({
  title,
  description,
  actionHref = "/",
  actionLabel = "На главную",
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="mx-auto max-w-[560px]">
      <div className="card flex flex-col items-center px-6 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warn-soft text-warn">
          <Lock className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
        <p className="mt-2 max-w-[420px] text-sm leading-6 text-muted">{description}</p>
        <Link href={actionHref} className={buttonClasses("secondary", "md", "mt-5")}>
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}
