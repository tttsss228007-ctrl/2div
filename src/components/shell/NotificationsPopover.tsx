"use client";

import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Info,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { Popover } from "@/components/ui/Popover";
import { EmptyState } from "@/components/ui/EmptyState";
import { canViewEvent } from "@/demo/permissions";
import { getActiveUser } from "@/shared/selectors";
import { formatRelativeTime } from "@/shared/format";
import type { DemoNotification, NotificationType } from "@/demo/types";

const TYPE_ICONS: Record<NotificationType, LucideIcon> = {
  registration: ClipboardList,
  comment: MessageSquare,
  moderation: ShieldCheck,
  event_status: CalendarDays,
  role: Users,
  system: Info,
};

export function NotificationsPopover() {
  const { state, run } = useDemo();
  const router = useRouter();
  if (!state) return null;
  const user = getActiveUser(state);
  const items = state.notifications
    .filter((notification) => notification.userId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const unread = items.filter((item) => !item.readAt).length;

  const handleOpen = async (notification: DemoNotification, close: () => void) => {
    close();
    if (!notification.readAt) {
      await run({ type: "MARK_NOTIFICATION_READ", notificationId: notification.id });
    }
    if (notification.eventId) {
      const event = state.events.find((candidate) => candidate.id === notification.eventId);
      if (event && canViewEvent(user, event)) {
        router.push(`/events?event=${event.id}`);
      }
    }
  };

  const handleMarkAll = async () => {
    if (unread === 0) return;
    await run({ type: "MARK_ALL_NOTIFICATIONS_READ" });
  };

  return (
    <Popover
      label="Уведомления"
      panelClassName="w-[min(380px,calc(100vw-1.5rem))]"
      trigger={({ open, toggle, buttonRef, id }) => (
        <button
          ref={buttonRef}
          type="button"
          onClick={toggle}
          aria-label={unread > 0 ? `Уведомления, непрочитанных: ${unread}` : "Уведомления"}
          aria-expanded={open}
          aria-controls={id}
          className={clsx(
            "relative flex h-9 w-9 items-center justify-center rounded-ctl text-muted transition-colors hover:bg-hover hover:text-ink",
            open && "bg-hover text-ink",
          )}
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden />
          {unread > 0 ? (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      )}
    >
      {({ close }) => (
        <div>
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex items-baseline gap-2">
              <p className="text-sm font-semibold text-ink">Уведомления</p>
              {unread > 0 ? <span className="text-[12px] text-faint">{unread} новых</span> : null}
            </div>
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              disabled={unread === 0}
              className="rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
            >
              Прочитать все
            </button>
          </div>

          {!user.notificationsEnabled ? (
            <p className="border-b border-line bg-warn-soft px-4 py-2 text-[12.5px] leading-4 text-warn">
              Уведомления отключены в профиле — новые записи приходить не будут.
            </p>
          ) : null}

          {items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="Пока нет уведомлений"
              description="Здесь появятся заявки, комментарии и решения по модерации."
              compact
              className="m-3 border-0"
            />
          ) : (
            <div className="scrollbar-slim max-h-[400px] divide-y divide-line overflow-y-auto">
              {items.map((notification) => {
                const Icon = TYPE_ICONS[notification.type];
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void handleOpen(notification, close)}
                    className={clsx(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-hover",
                      !notification.readAt && "bg-subtle",
                    )}
                  >
                    <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-line bg-panel text-muted">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span className="flex-1 text-[13px] font-semibold leading-[18px] text-ink">
                          {notification.title}
                        </span>
                        {!notification.readAt ? (
                          <span
                            className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent"
                            aria-label="Непрочитанное"
                          />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-[18px] text-muted">
                        {notification.body}
                      </span>
                      <span className="mt-1 block text-[11.5px] text-faint">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Popover>
  );
}
