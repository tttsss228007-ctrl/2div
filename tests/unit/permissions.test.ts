import { describe, expect, it } from "vitest";
import { createSeedState } from "@/demo/seed";
import {
  canAccessAdmin,
  canChangeRole,
  canCreateEvent,
  canDeleteComment,
  canEditComment,
  canEditEvent,
  canManageRegistrations,
  canManageSettings,
  canModerateEvent,
  canReactOrComment,
  canRegisterForEvent,
  canTransitionStatus,
  canViewEvent,
  getAllowedNextStatuses,
  getPublishPolicy,
  getRoleChangeError,
  hasAnyCreatePermission,
  isAdminOrOwner,
  visibleEventsFor,
} from "@/demo/permissions";
import type { DemoEvent, DemoUser } from "@/demo/types";

const NOW = new Date(2026, 11, 24, 12, 0, 0);
const state = createSeedState(NOW);

function user(id: string): DemoUser {
  const found = state.users.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Нет пользователя ${id}`);
  return found;
}

function event(id: string): DemoEvent {
  const found = state.events.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Нет ивента ${id}`);
  return found;
}

function category(id: string) {
  const found = state.categories.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Нет категории ${id}`);
  return found;
}

describe("роли и доступ к администрированию", () => {
  it("владелец и администратор имеют доступ к панели, участник — нет", () => {
    expect(canAccessAdmin(user("u-owner"))).toBe(true);
    expect(canAccessAdmin(user("u-admin"))).toBe(true);
    expect(canAccessAdmin(user("u-member"))).toBe(false);
    expect(canAccessAdmin(null)).toBe(false);
  });

  it("настройки доступны только владельцу", () => {
    expect(canManageSettings(user("u-owner"))).toBe(true);
    expect(canManageSettings(user("u-admin"))).toBe(false);
    expect(canManageSettings(user("u-member"))).toBe(false);
  });

  it("isAdminOrOwner различает роли", () => {
    expect(isAdminOrOwner(user("u-owner"))).toBe(true);
    expect(isAdminOrOwner(user("u-admin"))).toBe(true);
    expect(isAdminOrOwner(user("u-member"))).toBe(false);
    expect(isAdminOrOwner(undefined)).toBe(false);
  });
});

describe("политика создания и публикации", () => {
  it("владелец и администратор публикуют напрямую в любой категории", () => {
    for (const actor of [user("u-owner"), user("u-admin")]) {
      expect(getPublishPolicy(actor, category("cat-quiz"))).toBe("DIRECT");
      expect(getPublishPolicy(actor, category("cat-competitions"))).toBe("DIRECT");
      expect(getPublishPolicy(actor, category("cat-tournaments"))).toBe("DIRECT");
      expect(canCreateEvent(actor, category("cat-quiz"))).toBe(true);
    }
  });

  it("участник: турниры — напрямую, конкурсы — модерация, квизы — запрещено", () => {
    const member = user("u-member");
    expect(getPublishPolicy(member, category("cat-tournaments"))).toBe("DIRECT");
    expect(getPublishPolicy(member, category("cat-game-nights"))).toBe("DIRECT");
    expect(getPublishPolicy(member, category("cat-competitions"))).toBe("MODERATION");
    expect(getPublishPolicy(member, category("cat-meetings"))).toBe("MODERATION");
    expect(getPublishPolicy(member, category("cat-quiz"))).toBe("FORBIDDEN");
    expect(canCreateEvent(member, category("cat-quiz"))).toBe(false);
    expect(canCreateEvent(member, category("cat-meetings"))).toBe(true);
    expect(hasAnyCreatePermission(member, state.categories)).toBe(true);
  });

  it("категория без публикации участниками даёт FORBIDDEN при memberCanCreate=true и moderation=false", () => {
    const member = user("u-member");
    const draftOnly = {
      ...category("cat-tournaments"),
      publishRoles: ["OWNER", "ADMIN"] as ("OWNER" | "ADMIN" | "MEMBER")[],
    };
    expect(canCreateEvent(member, draftOnly)).toBe(true);
    expect(getPublishPolicy(member, draftOnly)).toBe("FORBIDDEN");
  });

  it("hasAnyCreatePermission = false, если участникам ничего не разрешено", () => {
    const member = user("u-member");
    const locked = state.categories.map((item) => ({
      ...item,
      createRoles: ["OWNER", "ADMIN"] as ("OWNER" | "ADMIN" | "MEMBER")[],
    }));
    expect(hasAnyCreatePermission(member, locked)).toBe(false);
    expect(hasAnyCreatePermission(user("u-admin"), locked)).toBe(true);
  });
});

describe("видимость ивентов", () => {
  it("участник видит опубликованные и свои черновики, но не чужие", () => {
    const member = user("u-member");
    expect(canViewEvent(member, event("ev-valorant"))).toBe(true);
    expect(canViewEvent(member, event("ev-chess"))).toBe(true);
    expect(canViewEvent(member, event("ev-competition"))).toBe(true);
    expect(canViewEvent(user("u-dasha"), event("ev-chess"))).toBe(false);
    expect(canViewEvent(user("u-dasha"), event("ev-competition"))).toBe(false);
  });

  it("администрация видит все ивенты, включая черновики", () => {
    expect(visibleEventsFor(state, user("u-owner"))).toHaveLength(state.events.length);
    expect(visibleEventsFor(state, user("u-admin"))).toHaveLength(state.events.length);
  });

  it("visibleEventsFor участника скрывает чужие черновики", () => {
    const visible = visibleEventsFor(state, user("u-dasha")).map((item) => item.id);
    expect(visible).not.toContain("ev-chess");
    expect(visible).not.toContain("ev-competition");
    expect(visible).toContain("ev-coop");
    const memberVisible = visibleEventsFor(state, user("u-member")).map((item) => item.id);
    expect(memberVisible).toContain("ev-chess");
    expect(memberVisible).toContain("ev-competition");
  });
});

describe("редактирование ивентов", () => {
  it("отменённые и архивные ивенты нельзя редактировать даже владельцу", () => {
    expect(canEditEvent(user("u-owner"), event("ev-lan"))).toBe(false);
    expect(canEditEvent(user("u-owner"), event("ev-anniversary"))).toBe(false);
    expect(canEditEvent(user("u-admin"), event("ev-lan"))).toBe(false);
  });

  it("участник редактирует только свои DRAFT/PUBLISHED/COMPLETED", () => {
    const member = user("u-member");
    expect(canEditEvent(member, event("ev-coop"))).toBe(true);
    expect(canEditEvent(member, event("ev-chess"))).toBe(true);
    expect(canEditEvent(member, event("ev-competition"))).toBe(true);
    expect(canEditEvent(member, event("ev-valorant"))).toBe(false);
    expect(canEditEvent(user("u-dasha"), event("ev-coop"))).toBe(false);
  });

  it("администратор редактирует чужие ивенты, включая черновики и завершённые", () => {
    expect(canEditEvent(user("u-admin"), event("ev-chess"))).toBe(true);
    expect(canEditEvent(user("u-admin"), event("ev-artbattle"))).toBe(true);
    expect(canEditEvent(user("u-owner"), event("ev-competition"))).toBe(true);
  });
});

describe("переходы статусов", () => {
  it("допустимые следующие статусы по текущему статусу", () => {
    expect(getAllowedNextStatuses(event("ev-valorant"))).toEqual(["COMPLETED", "CANCELLED"]);
    expect(getAllowedNextStatuses(event("ev-artbattle"))).toEqual(["ARCHIVED"]);
    expect(getAllowedNextStatuses(event("ev-lan"))).toEqual(["ARCHIVED"]);
    expect(getAllowedNextStatuses(event("ev-anniversary"))).toEqual([]);
    expect(getAllowedNextStatuses(event("ev-chess"))).toEqual(["ARCHIVED"]);
    expect(getAllowedNextStatuses(event("ev-competition"))).toEqual([]);
  });

  it("архивировать ивент на модерации нельзя", () => {
    expect(canTransitionStatus(user("u-admin"), event("ev-competition"), "ARCHIVED")).toBe(false);
    expect(canTransitionStatus(user("u-owner"), event("ev-competition"), "ARCHIVED")).toBe(false);
  });

  it("автор и администрация могут менять статус, посторонний участник — нет", () => {
    expect(canTransitionStatus(user("u-member"), event("ev-coop"), "COMPLETED")).toBe(true);
    expect(canTransitionStatus(user("u-dasha"), event("ev-coop"), "COMPLETED")).toBe(false);
    expect(canTransitionStatus(user("u-admin"), event("ev-coop"), "CANCELLED")).toBe(true);
    expect(canTransitionStatus(user("u-admin"), event("ev-valorant"), "ARCHIVED")).toBe(false);
  });
});

describe("модерация, регистрация, реакции и комментарии", () => {
  it("модерировать можно только DRAFT + PENDING и только администрации", () => {
    expect(canModerateEvent(user("u-admin"), event("ev-competition"))).toBe(true);
    expect(canModerateEvent(user("u-owner"), event("ev-competition"))).toBe(true);
    expect(canModerateEvent(user("u-member"), event("ev-competition"))).toBe(false);
    expect(canModerateEvent(user("u-admin"), event("ev-chess"))).toBe(false);
  });

  it("регистрация доступна только на PUBLISHED с включённой регистрацией", () => {
    expect(canRegisterForEvent(user("u-dasha"), event("ev-quiz"))).toBe(true);
    expect(canRegisterForEvent(user("u-dasha"), event("ev-cs2"))).toBe(false);
    expect(canRegisterForEvent(user("u-dasha"), event("ev-chess"))).toBe(false);
    expect(canRegisterForEvent(user("u-dasha"), event("ev-artbattle"))).toBe(false);
  });

  it("управлять заявками могут организатор и администрация", () => {
    expect(canManageRegistrations(user("u-member"), event("ev-coop"))).toBe(true);
    expect(canManageRegistrations(user("u-admin"), event("ev-coop"))).toBe(true);
    expect(canManageRegistrations(user("u-dasha"), event("ev-coop"))).toBe(false);
  });

  it("реакции и комментарии запрещены в архиве", () => {
    expect(canReactOrComment(user("u-owner"), event("ev-anniversary"))).toBe(false);
    expect(canReactOrComment(user("u-member"), event("ev-anniversary"))).toBe(false);
    expect(canReactOrComment(user("u-member"), event("ev-valorant"))).toBe(true);
  });

  it("комментарий редактирует только автор, удаляет автор или администрация", () => {
    const comment = state.comments.find((item) => item.id === "c-1");
    if (!comment) throw new Error("Нет комментария c-1");
    const valorant = event("ev-valorant");
    expect(canEditComment(user("u-dasha"), valorant, comment)).toBe(true);
    expect(canEditComment(user("u-admin"), valorant, comment)).toBe(false);
    expect(canDeleteComment(user("u-dasha"), valorant, comment)).toBe(true);
    expect(canDeleteComment(user("u-admin"), valorant, comment)).toBe(true);
    expect(canDeleteComment(user("u-maxim"), valorant, comment)).toBe(false);
    const archived = event("ev-anniversary");
    const archivedComment = state.comments.find((item) => item.eventId === archived.id);
    if (!archivedComment) throw new Error("Нет комментария в архиве");
    expect(canDeleteComment(user("u-owner"), archived, archivedComment)).toBe(false);
  });
});

describe("изменение ролей", () => {
  it("владелец может повышать и понижать, но не менять себя и не назначать второго владельца", () => {
    const owner = user("u-owner");
    expect(canChangeRole(owner, user("u-member"))).toBe(true);
    expect(canChangeRole(owner, user("u-admin"))).toBe(true);
    expect(canChangeRole(owner, owner)).toBe(false);
    expect(getRoleChangeError(owner, user("u-member"), "ADMIN")).toBeNull();
    expect(getRoleChangeError(owner, user("u-admin"), "MEMBER")).toBeNull();
    expect(getRoleChangeError(owner, owner, "ADMIN")).toMatch(/владельца/);
    expect(getRoleChangeError(owner, user("u-member"), "OWNER")).toMatch(/один владелец/);
  });

  it("администратор не может трогать владельца и собственную роль и назначать владельца", () => {
    const admin = user("u-admin");
    expect(canChangeRole(admin, user("u-owner"))).toBe(false);
    expect(canChangeRole(admin, admin)).toBe(false);
    expect(canChangeRole(admin, user("u-member"))).toBe(true);
    expect(getRoleChangeError(admin, user("u-owner"), "MEMBER")).toMatch(/владельца/);
    expect(getRoleChangeError(admin, admin, "MEMBER")).toMatch(/собственную роль/);
    expect(getRoleChangeError(admin, user("u-member"), "OWNER")).toMatch(/только владелец/);
    expect(getRoleChangeError(admin, user("u-member"), "ADMIN")).toBeNull();
  });

  it("участник не может менять роли", () => {
    expect(canChangeRole(user("u-member"), user("u-dasha"))).toBe(false);
    expect(getRoleChangeError(user("u-member"), user("u-dasha"), "ADMIN")).toMatch(/Недостаточно прав/);
  });
});
