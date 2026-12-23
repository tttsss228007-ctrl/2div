import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { DemoProvider } from "@/components/providers/DemoProvider";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: {
    default: "2DIV Events — ивенты сообщества",
    template: "%s · 2DIV Events",
  },
  description:
    "Платформа управления ивентами Discord-сообщества 2DIV: афиша, регистрация, комментарии, модерация и аналитика.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('2div-theme');if(t!=='light'&&t!=='dark'){t='dark';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>
            <DemoProvider>
              <AppShell>{children}</AppShell>
            </DemoProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
