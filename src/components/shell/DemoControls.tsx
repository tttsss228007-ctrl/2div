"use client";

import { useId, useState } from "react";
import { FlaskConical, RotateCcw } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Select } from "@/components/ui/Form";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getActiveUser } from "@/shared/selectors";
import { ROLE_LABELS } from "@/shared/constants";
import type { DemoUser } from "@/demo/types";

const PERSONA_IDS = ["u-owner", "u-admin", "u-member"];

export function getDemoPersonas(users: DemoUser[], activeUserId: string): DemoUser[] {
  const personas = PERSONA_IDS.map((id) => users.find((user) => user.id === id)).filter(
    (user): user is DemoUser => Boolean(user),
  );
  const active = users.find((user) => user.id === activeUserId);
  if (active && !personas.some((user) => user.id === active.id)) personas.push(active);
  return personas;
}

export function RoleSwitcher({
  id,
  className,
}: {
  id?: string;
  className?: string;
}) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const { state, run } = useDemo();
  const { toast } = useToast();
  const [switching, setSwitching] = useState(false);
  if (!state) return null;
  const user = getActiveUser(state);
  const personas = getDemoPersonas(state.users, user.id);

  const handleChange = async (userId: string) => {
    if (userId === user.id) return;
    const target = state.users.find((candidate) => candidate.id === userId);
    if (!target) return;
    setSwitching(true);
    const result = await run({ type: "SET_ACTIVE_USER", userId });
    setSwitching(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: `Вы смотрите как ${target.displayName}`,
        description: `Роль: ${ROLE_LABELS[target.role].toLowerCase()} · демо-профиль @${target.username}`,
      });
    }
  };

  return (
    <Select
      id={selectId}
      aria-label="Демо-профиль"
      value={user.id}
      disabled={switching}
      onChange={(event) => void handleChange(event.target.value)}
      wrapperClassName={clsx("w-full", className)}
      className="h-9 min-h-0 py-0 text-[13px]"
    >
      {personas.map((persona) => (
        <option key={persona.id} value={persona.id}>
          {persona.displayName} — {ROLE_LABELS[persona.role]}
        </option>
      ))}
    </Select>
  );
}

export function ResetDemoButton({
  variant = "secondary",
  size = "sm",
  className,
  label = "Сбросить демо",
  onBeforeOpen,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  label?: string;
  onBeforeOpen?: () => void;
}) {
  const { state, resetDemo, busy } = useDemo();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const activeUserId = state ? state.activeUserId : undefined;

  const handleConfirm = async () => {
    setResetting(true);
    await resetDemo(activeUserId);
    setResetting(false);
    setOpen(false);
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden />}
        onClick={() => {
          onBeforeOpen?.();
          setOpen(true);
        }}
        disabled={busy && !open}
      >
        {label}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => {
          if (!resetting) setOpen(false);
        }}
        onConfirm={handleConfirm}
        title="Сбросить демо-данные?"
        description="Все изменения демо-состояния будут удалены без возможности отмены."
        confirmLabel="Сбросить данные"
        tone="danger"
        loading={resetting}
      >
        Ивенты, заявки, комментарии, реакции, роли пользователей, категории, настройки и журнал
        действий вернутся к исходному состоянию. Текущий демо-профиль сохранится.
      </ConfirmDialog>
    </>
  );
}

export function DemoPanel({ className }: { className?: string }) {
  const selectId = useId();
  return (
    <div className={clsx("rounded-[12px] border border-line bg-canvas/60 p-3", className)}>
      <div className="flex items-center gap-2">
        <FlaskConical className="h-3.5 w-3.5 text-accent" aria-hidden />
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Демо-режим</p>
      </div>
      <label htmlFor={selectId} className="mt-2.5 block text-[12px] text-faint">
        Смотреть как
      </label>
      <RoleSwitcher id={selectId} className="mt-1" />
      <ResetDemoButton variant="ghost" size="sm" className="mt-2 w-full justify-start px-2" />
    </div>
  );
}
