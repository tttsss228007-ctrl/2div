"use client";

import { useState } from "react";
import { Lock, ShieldCheck, UserCog } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Form";
import { RoleBadge } from "@/components/ui/StatusBadges";
import {
  canChangeRole,
  getRoleChangeError,
  isOwner,
} from "@/demo/permissions";
import { ROLE_LABELS } from "@/shared/constants";
import { formatTimestamp } from "@/shared/format";
import { getActiveUser } from "@/shared/selectors";
import type { DemoState, DemoUser, Role } from "@/demo/types";

function lockReason(actor: DemoUser, target: DemoUser): string | null {
  if (!canChangeRole(actor, target)) {
    if (target.id === actor.id) return "Нельзя изменить собственную роль";
    if (target.role === "OWNER") return "Роль владельца изменить нельзя";
    return "Недостаточно прав";
  }
  return null;
}

export function UsersTab({ state }: { state: DemoState }) {
  const { run } = useDemo();
  const { toast } = useToast();
  const actor = getActiveUser(state);
  const owner = isOwner(actor);
  const [pendingChange, setPendingChange] = useState<{
    target: DemoUser;
    nextRole: Role;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const orderedUsers = [...state.users].sort((a, b) => {
    const rank: Record<Role, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };
    return rank[a.role] - rank[b.role] || a.displayName.localeCompare(b.displayName, "ru");
  });

  const grantableRoles: Role[] = ["MEMBER", "ADMIN"];

  const requestChange = (target: DemoUser, nextRole: Role) => {
    if (nextRole === target.role) return;
    const error = getRoleChangeError(actor, target, nextRole);
    if (error) {
      toast({ tone: "danger", title: "Роль не изменена", description: error });
      return;
    }
    setPendingChange({ target, nextRole });
  };

  const confirmChange = async () => {
    if (!pendingChange || saving) return;
    setSaving(true);
    const { target, nextRole } = pendingChange;
    const result = await run(
      { type: "SET_USER_ROLE", userId: target.id, role: nextRole },
      { silent: true },
    );
    setSaving(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Роль изменена",
        description: `${target.displayName} теперь — ${ROLE_LABELS[nextRole].toLowerCase()}.`,
      });
      setPendingChange(null);
    } else {
      toast({ tone: "danger", title: "Не удалось изменить роль", description: result.error.message });
      setPendingChange(null);
    }
  };

  const adminCount = state.users.filter((user) => user.role === "ADMIN").length;
  const memberCount = state.users.filter((user) => user.role === "MEMBER").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Пользователи и роли</h2>
          <p className="mt-0.5 max-w-[680px] text-[13px] leading-5 text-muted">
            Владелец может назначать администраторов, администраторы — менять роли участников.
            Роль владельца и собственную роль изменить нельзя.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="violet">Владелец: 1</Badge>
          <Badge tone="info">Администраторы: {adminCount}</Badge>
          <Badge tone="neutral">Участники: {memberCount}</Badge>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <caption className="sr-only">
              Пользователи сообщества, их роли и управление ролью
            </caption>
            <thead className="bg-subtle/60 text-[11.5px] uppercase tracking-[0.06em] text-faint">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                  Пользователь
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Discord ID
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  В сообществе с
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Роль
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                  Изменить роль
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orderedUsers.map((target) => {
                const reason = lockReason(actor, target);
                const lock = !canChangeRole(actor, target);
                const isSelf = target.id === actor.id;
                return (
                  <tr key={target.id} className="transition-colors hover:bg-hover/40">
                    <th scope="row" className="px-4 py-3 text-left font-normal sm:px-5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={target.displayName} color={target.avatarColor} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-ink">
                              {target.displayName}
                            </span>
                            {isSelf ? <Badge tone="accent">Это вы</Badge> : null}
                          </div>
                          <span className="block truncate text-[12px] text-faint">
                            @{target.username}
                          </span>
                        </div>
                      </div>
                    </th>
                    <td className="px-3 py-3">
                      <code className="font-mono text-[12px] text-muted">{target.discordId}</code>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">
                      {formatTimestamp(target.createdAt, false)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <RoleBadge role={target.role} />
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      {lock ? (
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-faint">
                          <Lock className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                          {reason}
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <label htmlFor={`role-select-${target.id}`} className="sr-only">
                            Роль пользователя {target.displayName}
                          </label>
                          <Select
                            id={`role-select-${target.id}`}
                            data-user-role-select={target.id}
                            value={target.role}
                            disabled={saving}
                            wrapperClassName="w-[148px]"
                            className="h-9 min-h-0 py-0 text-[13px]"
                            onChange={(event) =>
                              requestChange(target, event.target.value as Role)
                            }
                          >
                            {grantableRoles.map((role) => (
                              <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-subtle/70 px-4 py-3 text-[12.5px] leading-[18px] text-muted">
        {owner ? (
          <UserCog className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
        ) : (
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-info" aria-hidden />
        )}
        <span>
          {owner
            ? "Как владелец вы можете повышать участников до администраторов и понижать администраторов. Назначить второго владельца или изменить собственную роль нельзя."
            : "Как администратор вы можете менять роли участников и других администраторов, но не можете трогать владельца и собственную роль. Назначить владельца может только владелец — и эта роль не передаётся через панель."}
        </span>
      </div>

      <ConfirmDialog
        open={pendingChange !== null}
        onClose={() => {
          if (!saving) setPendingChange(null);
        }}
        onConfirm={confirmChange}
        loading={saving}
        title="Изменить роль пользователя?"
        confirmLabel="Изменить роль"
        description={
          pendingChange
            ? `${pendingChange.target.displayName}: ${ROLE_LABELS[pendingChange.target.role]} → ${ROLE_LABELS[pendingChange.nextRole]}. Пользователь получит уведомление и новый набор прав.`
            : undefined
        }
      >
        <p className="text-[13px] leading-5 text-muted">
          Изменение роли сразу вступит в силу в демо-состоянии и попадёт в журнал действий.
        </p>
      </ConfirmDialog>
    </div>
  );
}
