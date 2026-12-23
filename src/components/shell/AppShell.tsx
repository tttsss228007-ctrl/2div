"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { Sidebar, SidebarContent } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { SearchDialog } from "@/components/shell/SearchDialog";
import { Button } from "@/components/ui/Button";

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
      <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-accent text-[15px] font-extrabold tracking-tight text-accent-ink">
        2D
      </span>
      <div className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden />
        Загружаем демо-данные…
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, error, reload } = useDemo();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  if (!state) {
    if (error) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-base font-semibold text-ink">Не удалось загрузить демо-режим</p>
            <p className="mt-1 max-w-[380px] text-sm leading-6 text-muted">{error}</p>
          </div>
          <Button variant="secondary" onClick={() => void reload()}>
            Попробовать снова
          </Button>
        </div>
      );
    }
    return <LoadingScreen />;
  }

  return (
    <div className="min-h-dvh">
      <Sidebar />

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Навигация">
          <div
            className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-[292px] max-w-[86vw] border-r border-line bg-panel shadow-[var(--shadow-panel)] animate-slide-in-left">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-faint transition-colors hover:bg-hover hover:text-ink"
              aria-label="Закрыть меню"
              data-autofocus
            >
              <X className="h-[18px] w-[18px]" aria-hidden />
            </button>
            <SidebarContent variant="mobile" onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-dvh flex-col lg:pl-[260px]">
        <Topbar onOpenSearch={() => setSearchOpen(true)} onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
