"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Info,
  ScrollText,
  Settings,
  ShieldCheck,
  Tags,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Badge } from "@/components/ui/Badge";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { RoleBadge } from "@/components/ui/StatusBadges";
import { ModerationTab } from "@/components/admin/ModerationTab";
import { UsersTab } from "@/components/admin/UsersTab";
import { CategoriesTab } from "@/components/admin/CategoriesTab";
import { AuditTab } from "@/components/admin/AuditTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import {
  canAccessAdmin,
  canManageSettings,
  isOwner,
} from "@/demo/permissions";
import { getActiveUser, getPendingEvents } from "@/shared/selectors";

type AdminTab = "moderation" | "users" | "categories" | "audit" | "settings";

const TAB_IDS: AdminTab[] = ["moderation", "users", "categories", "audit", "settings"];

const TAB_DEFS: { id: AdminTab; label: string; icon: LucideIcon; ownerOnly?: boolean }[] = [
  { id: "moderation", label: "Модерация", icon: ShieldCheck },
  { id: "users", label: "Пользователи", icon: UsersRound },
  { id: "categories", label: "Категории", icon: Tags },
  { id: "audit", label: "Журнал", icon: ScrollText },
  { id: "settings", label: "Настройки", icon: Settings, ownerOnly: true },
];

function resolveTab(raw: string | null): AdminTab {
  return raw && (TAB_IDS as string[]).includes(raw) ? (raw as AdminTab) : "moderation";
}

export function AdminView() {
  const { state } = useDemo();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = resolveTab(tabParam);

  if (!state) return null;
  const user = getActiveUser(state);

  if (!canAccessAdmin(user)) {
    return (
      <AccessDenied
        title="Раздел доступен только администрации"
        description="Модерация, управление пользователями, категориями и журналом доступны владельцу и администраторам сообщества. Смените демо-профиль в боковой панели, чтобы проверить доступ."
        actionHref="/events"
        actionLabel="К ивентам"
      />
    );
  }

  const owner = isOwner(user);
  const canSettings = canManageSettings(user);
  const pendingCount = getPendingEvents(state).length;
  const visibleTabs = TAB_DEFS.filter((tab) => !tab.ownerOnly || owner);
  const settingsDenied = activeTab === "settings" && !canSettings;
  const effectiveTab: AdminTab = settingsDenied ? "moderation" : activeTab;

  const selectTab = (tab: AdminTab) => {
    router.replace(tab === "moderation" ? "/admin" : `/admin?tab=${tab}`, { scroll: false });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            Управление сообществом
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
              Администрирование
            </h1>
            <RoleBadge role={user.role} />
          </div>
          <p className="mt-1 max-w-[680px] text-[13.5px] leading-5 text-muted">
            {owner
              ? "Вам доступны все разделы, включая настройки платформы и демо-проверку Discord. Роль владельца нельзя изменить или передать через панель."
              : "Вам доступны модерация, пользователи, категории и журнал действий. Настройки платформы и демо-проверка Discord видны только владельцу."}
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-[11px] border border-line bg-subtle/70 px-3.5 py-2.5 text-[12.5px] leading-[18px] text-muted lg:max-w-[330px]">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
          <span>
            Демо-режим: смените профиль в боковой панели или профиле, чтобы проверить ограничения
            для администратора и участника.
          </span>
        </div>
      </div>

      <div className="scrollbar-slim -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
        <div role="tablist" aria-label="Разделы администрирования" className="flex min-w-max gap-1">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const selected = !settingsDenied && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`admin-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls="admin-tabpanel"
                data-admin-tab={tab.id}
                onClick={() => selectTab(tab.id)}
                className={clsx(
                  "-mb-px inline-flex h-10 items-center gap-2 rounded-t-lg border-b-2 px-3.5 text-[13.5px] font-medium transition-colors",
                  selected
                    ? "border-accent text-ink"
                    : "border-transparent text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                <Icon
                  className={clsx("h-4 w-4", selected ? "text-accent" : "text-faint")}
                  aria-hidden
                />
                {tab.label}
                {tab.id === "moderation" && pendingCount > 0 ? (
                  <span className="rounded-full bg-warn-soft px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-warn">
                    {pendingCount}
                  </span>
                ) : null}
                {tab.ownerOnly ? (
                  <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] leading-none text-faint">
                    владелец
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="admin-tabpanel"
        role="tabpanel"
        aria-labelledby={
          settingsDenied ? "admin-tab-moderation" : `admin-tab-${activeTab}`
        }
        tabIndex={-1}
      >
        {settingsDenied ? (
          <AccessDenied
            title="Настройки доступны только владельцу"
            description="Вкладка «Настройки», включая параметры Discord и демо-проверку, скрыта от администраторов. Изменения настроек отклоняются и на стороне демо-сервера. Смените демо-профиль на владельца, чтобы открыть раздел."
            actionHref="/admin"
            actionLabel="К модерации"
          />
        ) : effectiveTab === "moderation" ? (
          <ModerationTab state={state} />
        ) : effectiveTab === "users" ? (
          <UsersTab state={state} />
        ) : effectiveTab === "categories" ? (
          <CategoriesTab state={state} />
        ) : effectiveTab === "audit" ? (
          <AuditTab state={state} />
        ) : (
          <SettingsTab state={state} />
        )}
      </div>

      {!settingsDenied && effectiveTab === "moderation" && pendingCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
          <Badge tone="warn">Очередь: {pendingCount}</Badge>
          <span>
            Решение по модерации уведомляет автора и записывается в журнал действий.
          </span>
        </div>
      ) : null}
    </div>
  );
}
