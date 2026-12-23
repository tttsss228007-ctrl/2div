import type {
  Category,
  DemoEvent,
  DemoState,
  DemoUser,
  EventComment,
  EventStatus,
  Role,
} from "@/demo/types";

export type PublishPolicy = "DIRECT" | "MODERATION" | "FORBIDDEN";

export function isAdminOrOwner(user: DemoUser | null | undefined): boolean {
  return !!user && (user.role === "OWNER" || user.role === "ADMIN");
}

export function isOwner(user: DemoUser | null | undefined): boolean {
  return !!user && user.role === "OWNER";
}

export function canAccessAdmin(user: DemoUser | null | undefined): boolean {
  return isAdminOrOwner(user);
}

export function canManageSettings(user: DemoUser | null | undefined): boolean {
  return isOwner(user);
}

export function canCreateEvent(user: DemoUser | null | undefined, category: Category | null | undefined): boolean {
  if (!user || !category) return false;
  if (isAdminOrOwner(user)) return true;
  return category.createRoles.includes("MEMBER");
}

export function getPublishPolicy(
  user: DemoUser | null | undefined,
  category: Category | null | undefined,
): PublishPolicy {
  if (!user || !category) return "FORBIDDEN";
  if (isAdminOrOwner(user)) return "DIRECT";
  if (!category.createRoles.includes("MEMBER")) return "FORBIDDEN";
  if (category.moderationRequired) return "MODERATION";
  if (category.publishRoles.includes("MEMBER")) return "DIRECT";
  return "FORBIDDEN";
}

export function hasAnyCreatePermission(user: DemoUser | null | undefined, categories: Category[]): boolean {
  return categories.some((category) => canCreateEvent(user, category));
}

export function canViewEvent(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  if (isAdminOrOwner(user)) return true;
  if (event.status !== "DRAFT") return true;
  return event.authorId === user.id;
}

export function visibleEventsFor(state: DemoState, user: DemoUser | null | undefined): DemoEvent[] {
  return state.events.filter((event) => canViewEvent(user, event));
}

export function canEditEvent(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  if (event.status === "CANCELLED" || event.status === "ARCHIVED") return false;
  if (isAdminOrOwner(user)) return true;
  if (event.authorId !== user.id) return false;
  return event.status === "DRAFT" || event.status === "PUBLISHED" || event.status === "COMPLETED";
}

export function canManageEventStatus(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  return isAdminOrOwner(user) || event.authorId === user.id;
}

export function canModerateEvent(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  return isAdminOrOwner(user) && event.status === "DRAFT" && event.moderationState === "PENDING";
}

export function canManageRegistrations(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  return isAdminOrOwner(user) || event.authorId === user.id;
}

export function canRegisterForEvent(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  if (!event.registrationEnabled) return false;
  if (event.status !== "PUBLISHED") return false;
  if (event.moderationState === "PENDING" || event.moderationState === "REJECTED") return false;
  return canViewEvent(user, event);
}

export function canReactOrComment(user: DemoUser | null | undefined, event: DemoEvent): boolean {
  if (!user) return false;
  if (event.status === "ARCHIVED") return false;
  return canViewEvent(user, event);
}

export function canEditComment(user: DemoUser | null | undefined, event: DemoEvent | undefined, comment: EventComment): boolean {
  if (!user || !event) return false;
  if (event.status === "ARCHIVED") return false;
  return comment.authorId === user.id;
}

export function canDeleteComment(user: DemoUser | null | undefined, event: DemoEvent | undefined, comment: EventComment): boolean {
  if (!user || !event) return false;
  if (event.status === "ARCHIVED") return false;
  return comment.authorId === user.id || isAdminOrOwner(user);
}

export function getAllowedNextStatuses(event: DemoEvent): EventStatus[] {
  switch (event.status) {
    case "PUBLISHED":
      return ["COMPLETED", "CANCELLED"];
    case "DRAFT": {
      const next: EventStatus[] = [];
      if (event.moderationState !== "PENDING") next.push("ARCHIVED");
      return next;
    }
    case "COMPLETED":
    case "CANCELLED":
      return ["ARCHIVED"];
    default:
      return [];
  }
}

export function canTransitionStatus(user: DemoUser | null | undefined, event: DemoEvent, next: EventStatus): boolean {
  if (!canManageEventStatus(user, event)) return false;
  return getAllowedNextStatuses(event).includes(next);
}

export function getRoleChangeError(actor: DemoUser | null | undefined, target: DemoUser | null | undefined, newRole: Role): string | null {
  if (!actor || !target) return "Пользователь не найден.";
  if (!isAdminOrOwner(actor)) return "Недостаточно прав для изменения ролей.";
  if (target.role === "OWNER") return "Роль владельца изменить нельзя.";
  if (actor.role === "ADMIN") {
    if (target.id === actor.id) return "Администратор не может изменить собственную роль.";
    if (newRole === "OWNER") return "Назначить владельца может только владелец.";
  }
  if (actor.role === "OWNER") {
    if (target.id === actor.id) return "Владелец не может изменить собственную роль.";
    if (newRole === "OWNER") return "В платформе может быть только один владелец.";
  }
  return null;
}

export function canChangeRole(actor: DemoUser | null | undefined, target: DemoUser | null | undefined): boolean {
  if (!actor || !target) return false;
  if (!isAdminOrOwner(actor)) return false;
  if (target.role === "OWNER") return false;
  if (target.id === actor.id) return false;
  return true;
}

export function eventStatusIsPublic(status: EventStatus): boolean {
  return status !== "DRAFT";
}
