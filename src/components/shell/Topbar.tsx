"use client";

import { Menu, Moon, Search, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { NotificationsPopover } from "@/components/shell/NotificationsPopover";
import { ProfileMenu } from "@/components/shell/ProfileMenu";

export function Topbar({
  onOpenSearch,
  onOpenMobileNav,
}: {
  onOpenSearch: () => void;
  onOpenMobileNav: () => void;
}) {
  const { theme, mounted, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const themeLabel = isDark ? "Включить светлую тему" : "Включить тёмную тему";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="-ml-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ctl text-muted transition-colors hover:bg-hover hover:text-ink lg:hidden"
          aria-label="Открыть меню"
        >
          <Menu className="h-[18px] w-[18px]" aria-hidden />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-9 min-w-0 max-w-[400px] flex-1 items-center gap-2 rounded-ctl border border-line bg-elevated px-3 text-left text-[13px] text-faint transition-colors hover:border-line-strong hover:text-muted"
          aria-label="Открыть поиск по ивентам"
        >
          <Search className="h-4 w-4 flex-shrink-0" aria-hidden />
          <span className="flex-1 truncate">Поиск по ивентам…</span>
          <kbd className="hidden flex-shrink-0 rounded border border-line bg-subtle px-1.5 py-0.5 text-[10.5px] font-medium leading-4 text-faint sm:inline-block">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex flex-shrink-0 items-center gap-0.5 sm:gap-1">
          <NotificationsPopover />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-ctl text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            {mounted && !isDark ? (
              <Moon className="h-[18px] w-[18px]" aria-hidden />
            ) : (
              <Sun className="h-[18px] w-[18px]" aria-hidden />
            )}
          </button>
          <div className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
