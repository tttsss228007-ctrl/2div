"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  ChartColumn,
  Home,
  Plus,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { DemoPanel } from "@/components/shell/DemoControls";
import { buttonClasses } from "@/components/ui/Button";
import {
  canAccessAdmin,
  hasAnyCreatePermission,
  visibleEventsFor,
} from "@/demo/permissions";
import { getActiveUser, getPendingEvents } from "@/shared/selectors";

function NavLink({
  href,
  icon: Icon,
  label,
  active,
  onClick,
  badge,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick?: () => void;
  badge?: string;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "relative flex h-9 items-center gap-2.5 rounded-[9px] px-3 text-[13.5px] font-medium transition-colors",
        active ? "bg-subtle text-ink" : "text-muted hover:bg-hover hover:text-ink",
      )}
    >
      {active ? (
        <span
          className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent"
          aria-hidden
        />
      ) : null}
      <Icon
        className={clsx("h-[17px] w-[17px] flex-shrink-0", active ? "text-accent" : "text-faint")}
        aria-hidden
      />
      <span className="flex-1 truncate">{label}</span>
      {badge ? (
        <span className="rounded-full bg-warn-soft px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-warn">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

export function SidebarContent({
  variant,
  onNavigate,
}: {
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/";
  const { state } = useDemo();
  if (!state) return null;

  const user = getActiveUser(state);
  const admin = canAccessAdmin(user);
  const canCreate = hasAnyCreatePermission(user, state.categories);
  const visible = visibleEventsFor(state, user);
  const pendingCount = admin ? getPendingEvents(state).length : 0;
  const communityName = state.settings.communityName || "2DIV";

  const isHome = pathname === "/";
  const isEvents = pathname === "/events" || pathname.startsWith("/events/");
  const isAnalytics = pathname.startsWith("/analytics");
  const isAdmin = pathname.startsWith("/admin");

  return (
    <div className="flex h-full min-h-0 flex-col px-3 py-4">
      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center gap-2.5 rounded-[10px] px-2 py-1.5"
        aria-label={`${communityName} Events — на главную`}
      >
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px] bg-accent text-[12.5px] font-extrabold tracking-tight text-accent-ink">
          2D
        </span>
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[16px] font-semibold tracking-[-0.02em] text-ink">
            {communityName}
          </span>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            Events
          </span>
        </span>
      </Link>

      {canCreate ? (
        <Link
          href="/events/new"
          onClick={onNavigate}
          className={buttonClasses("primary", "md", "mt-4 w-full")}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Создать ивент
        </Link>
      ) : null}

      <nav className="scrollbar-slim mt-5 flex-1 overflow-y-auto" aria-label="Основная навигация">
        <div className="flex flex-col gap-0.5">
          <NavLink href="/" icon={Home} label="Главная" active={isHome} onClick={onNavigate} />

          {variant === "desktop" ? (
            <div className="group relative">
              <NavLink
                href="/events"
                icon={CalendarDays}
                label="Ивенты"
                active={isEvents}
                onClick={onNavigate}
              />
              <div className="invisible absolute left-full top-0 z-50 pl-2 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <div className="w-[252px] rounded-[14px] border border-line bg-panel p-1.5 shadow-[var(--shadow-panel)]">
                  <p className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-faint">
                    Категории
                  </p>
                  {state.categories.map((category) => {
                    const count = visible.filter((event) => event.categoryId === category.id).length;
                    return (
                      <Link
                        key={category.id}
                        href={`/events?category=${category.id}`}
                        onClick={onNavigate}
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink"
                      >
                        <span className="truncate">{category.name}</span>
                        <span className="text-[11.5px] tabular-nums text-faint">{count}</span>
                      </Link>
                    );
                  })}
                  <div className="my-1 h-px bg-line" />
                  <Link
                    href="/events"
                    onClick={onNavigate}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-hover"
                  >
                    Все ивенты
                    <ArrowUpRight className="h-3.5 w-3.5 text-faint" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              <NavLink
                href="/events"
                icon={CalendarDays}
                label="Ивенты"
                active={isEvents}
                onClick={onNavigate}
              />
              <div className="mb-1 ml-[22px] mt-0.5 flex flex-col gap-0.5 border-l border-line pl-3">
                {state.categories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/events?category=${category.id}`}
                    onClick={onNavigate}
                    className="rounded-md py-1.5 text-[13px] text-muted transition-colors hover:text-ink"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </>
          )}

          <NavLink
            href="/analytics"
            icon={ChartColumn}
            label="Аналитика"
            active={isAnalytics}
            onClick={onNavigate}
          />

          {admin ? (
            <NavLink
              href="/admin"
              icon={ShieldCheck}
              label="Администрирование"
              active={isAdmin}
              onClick={onNavigate}
              badge={pendingCount > 0 ? String(pendingCount) : undefined}
            />
          ) : null}
        </div>
      </nav>

      <DemoPanel className="mt-3 flex-shrink-0" />
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] border-r border-line bg-panel lg:block">
      <SidebarContent variant="desktop" />
    </aside>
  );
}
