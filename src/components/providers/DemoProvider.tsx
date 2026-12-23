"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { DemoAction, DemoActionResult, DemoError, DemoState } from "@/demo/types";
import { useToast } from "@/components/providers/ToastProvider";

interface DemoContextValue {
  state: DemoState | null;
  loading: boolean;
  error: string | null;
  busy: boolean;
  reload: () => Promise<void>;
  run: (action: DemoAction, options?: { silent?: boolean }) => Promise<DemoActionResult>;
  resetDemo: (userId?: string) => Promise<boolean>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

const NETWORK_ERROR: DemoError = {
  code: "NETWORK_ERROR",
  message: "Нет связи с демо-сервером. Убедитесь, что приложение запущено, и попробуйте снова.",
};

function isDemoErrorPayload(value: unknown): value is { ok: false; error: DemoError } {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { ok?: unknown; error?: unknown };
  return (
    candidate.ok === false &&
    !!candidate.error &&
    typeof candidate.error === "object" &&
    typeof (candidate.error as { message?: unknown }).message === "string"
  );
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [state, setState] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/demo/state", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as DemoState;
      if (mountedRef.current) setState(data);
    } catch {
      if (mountedRef.current) setError("Не удалось загрузить демо-состояние.");
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = useCallback(
    async (action: DemoAction, options?: { silent?: boolean }): Promise<DemoActionResult> => {
      setPendingCount((count) => count + 1);
      try {
        const response = await fetch("/api/demo/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        });
        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        if (payload && typeof payload === "object" && (payload as { ok?: unknown }).ok === true) {
          const result = payload as { ok: true; state: DemoState };
          if (mountedRef.current) setState(result.state);
          return result;
        }
        const failure: DemoError = isDemoErrorPayload(payload)
          ? payload.error
          : { code: "REQUEST_FAILED", message: "Не удалось выполнить действие. Попробуйте ещё раз." };
        if (!options?.silent) {
          toast({ tone: "danger", title: "Действие не выполнено", description: failure.message });
        }
        return { ok: false, error: failure };
      } catch {
        if (!options?.silent) {
          toast({ tone: "danger", title: "Действие не выполнено", description: NETWORK_ERROR.message });
        }
        return { ok: false, error: NETWORK_ERROR };
      } finally {
        if (mountedRef.current) setPendingCount((count) => Math.max(0, count - 1));
      }
    },
    [toast],
  );

  const resetDemo = useCallback(
    async (userId?: string): Promise<boolean> => {
      setPendingCount((count) => count + 1);
      try {
        const response = await fetch("/api/demo/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(userId ? { userId } : {}),
        });
        const payload: unknown = await response.json().catch(() => null);
        if (payload && typeof payload === "object" && (payload as { ok?: unknown }).ok === true) {
          const result = payload as { ok: true; state: DemoState };
          if (mountedRef.current) setState(result.state);
          toast({
            tone: "success",
            title: "Демо-данные восстановлены",
            description: "Ивенты, заявки, комментарии и журнал вернулись к исходному состоянию.",
          });
          return true;
        }
        toast({
          tone: "danger",
          title: "Не удалось сбросить демо-данные",
          description: "Попробуйте ещё раз.",
        });
        return false;
      } catch {
        toast({ tone: "danger", title: "Не удалось сбросить демо-данные", description: NETWORK_ERROR.message });
        return false;
      } finally {
        if (mountedRef.current) setPendingCount((count) => Math.max(0, count - 1));
      }
    },
    [toast],
  );

  const value = useMemo<DemoContextValue>(
    () => ({
      state,
      loading,
      error,
      busy: pendingCount > 0,
      reload,
      run,
      resetDemo,
    }),
    [state, loading, error, pendingCount, reload, run, resetDemo],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext);
  if (!context) throw new Error("useDemo должен использоваться внутри DemoProvider");
  return context;
}
