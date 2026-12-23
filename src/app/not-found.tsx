import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[560px]">
      <div className="card flex flex-col items-center px-6 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
          <Compass className="h-5 w-5" aria-hidden />
        </span>
        <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">
          Ошибка 404
        </p>
        <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">
          Страница не найдена
        </h1>
        <p className="mt-2 max-w-[420px] text-sm leading-6 text-muted">
          Возможно, ссылка устарела или адрес введён с опечаткой. Ивенты открываются прямо в
          афише — выберите нужный в ленте.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link href="/" className={buttonClasses("primary", "md")}>
            На главную
          </Link>
          <Link href="/events" className={buttonClasses("secondary", "md")}>
            К афише ивентов
          </Link>
        </div>
      </div>
    </div>
  );
}
