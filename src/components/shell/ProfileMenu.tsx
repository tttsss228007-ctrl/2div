"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, RotateCcw, ShieldCheck, UserCog } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Popover } from "@/components/ui/Popover";
import { Avatar } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/StatusBadges";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getDemoPersonas } from "@/components/shell/DemoControls";
import { canAccessAdmin } from "@/demo/permissions";
import { getActiveUser } from "@/shared/selectors";
import { ROLE_LABELS } from "@/shared/constants";

export function ProfileMenu() {
  const { state, run, resetDemo, busy } = useDemo();
  const { toast } = useToast();
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  if (!state) return null;

  const user = getActiveUser(state);
  const personas = getDemoPersonas(state.users, user.id);
  const admin = canAccessAdmin(user);

  const switchTo = async (userId: string, close: () => void) => {
    if (userId === user.id) {
      close();
      return;
    }
    close();
    const target = state.users.find((candidate) => candidate.id === userId);
    if (!target) return;
    const result = await run({ type: "SET_ACTIVE_USER", userId });
    if (result.ok) {
      toast({
        tone: "success",
        title: `Вы смотрите как ${target.displayName}`,
        description: `Роль: ${ROLE_LABELS[target.role].toLowerCase()} · демо-профиль @${target.username}`,
      });
    }
  };

  const handleReset = async () => {
    setResetting(true);
    await resetDemo(state.activeUserId);
    setResetting(false);
    setConfirmOpen(false);
  };

  return (
    <>
      <Popover
        label="Меню профиля"
        panelClassName="w-[276px]"
        trigger={({ open, toggle, buttonRef, id }) => (
          <button
            ref={buttonRef}
            type="button"
            onClick={toggle}
            aria-label="Меню профиля"
            aria-expanded={open}
            aria-controls={id}
            className={clsx(
              "flex h-9 items-center gap-2 rounded-ctl border border-transparent px-1.5 transition-colors hover:bg-hover sm:pr-2.5",
              open && "bg-hover",
            )}
          >
            <Avatar name={user.displayName} color={user.avatarColor} size="sm" />
            <span className="hidden max-w-[110px] truncate text-[13px] font-medium text-ink md:block">
              {user.displayName}
            </span>
            <ChevronDown className="hidden h-3.5 w-3.5 text-faint sm:block" aria-hidden />
          </button>
        )}
      >
        {({ close }) => (
          <div>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
              <Avatar name={user.displayName} color={user.avatarColor} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user.displayName}</p>
                <p className="truncate text-[12.5px] text-muted">@{user.username}</p>
                <RoleBadge role={user.role} className="mt-1.5" />
              </div>
            </div>

            <div className="p-1.5">
              <button
                type="button"
                onClick={() => {
                  close();
                  router.push("/profile");
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                <UserCog className="h-4 w-4 text-faint" aria-hidden />
                Профиль и настройки
              </button>
              {admin ? (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    router.push("/admin");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <ShieldCheck className="h-4 w-4 text-faint" aria-hidden />
                  Администрирование
                </button>
              ) : null}
            </div>

            <div className="border-t border-line p-1.5">
              <p className="px-2.5 pb-1 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-faint">
                Сменить роль (демо)
              </p>
              {personas.map((persona) => {
                const active = persona.id === user.id;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => void switchTo(persona.id, close)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink"
                  >
                    <Avatar name={persona.displayName} color={persona.avatarColor} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{persona.displayName}</span>
                      <span className="block text-[11.5px] text-faint">
                        {ROLE_LABELS[persona.role]}
                      </span>
                    </span>
                    {active ? <Check className="h-4 w-4 text-accent" aria-hidden /> : null}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-line p-1.5">
              <button
                type="button"
                onClick={() => {
                  close();
                  setConfirmOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                <RotateCcw className="h-4 w-4 text-faint" aria-hidden />
                Сбросить демо-данные
              </button>
            </div>
          </div>
        )}
      </Popover>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (!resetting) setConfirmOpen(false);
        }}
        onConfirm={handleReset}
        title="Сбросить демо-данные?"
        description="Все изменения демо-состояния будут удалены без возможности отмены."
        confirmLabel="Сбросить данные"
        tone="danger"
        loading={resetting}
      >
        Ивенты, заявки, комментарии, реакции, роли пользователей, категории, настройки и журнал
        действий вернутся к исходному состоянию. Текущий демо-профиль сохранится.
      </ConfirmDialog>
      <span className="sr-only" aria-live="polite">
        {busy ? "Выполняется действие" : ""}
      </span>
    </>
  );
}
