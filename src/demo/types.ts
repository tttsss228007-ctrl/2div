export type Role = "OWNER" | "ADMIN" | "MEMBER";

export type EventStatus = "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED" | "ARCHIVED";

export type ModerationState = "NONE" | "PENDING" | "APPROVED" | "REJECTED";

export type FieldType =
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "NUMBER"
  | "SELECT"
  | "RADIO"
  | "CHECKBOXES"
  | "YES_NO"
  | "DISCORD_AUTOFILL";

export type AutofillSource = "username" | "displayName";

export type ReactionType = "like" | "fire" | "celebrate" | "heart" | "eyes";

export type NotificationType =
  | "registration"
  | "comment"
  | "moderation"
  | "event_status"
  | "role"
  | "system";

export type AuditResult = "SUCCESS" | "DENIED" | "ERROR";

export type AuditEntityType =
  | "EVENT"
  | "REGISTRATION"
  | "COMMENT"
  | "REACTION"
  | "USER"
  | "CATEGORY"
  | "SETTINGS"
  | "AUTH";

export type AnswerValue = string | number | boolean | string[] | null;

export type RegistrationAnswers = Record<string, AnswerValue>;

export type ReactionTypeMap = Record<ReactionType, { emoji: string; label: string }>;

export interface DemoUser {
  id: string;
  discordId: string;
  username: string;
  displayName: string;
  role: Role;
  bio: string;
  avatarColor: string;
  notificationsEnabled: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  createRoles: Role[];
  publishRoles: Role[];
  moderationRequired: boolean;
}

export interface RegistrationField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  autofill?: AutofillSource;
}

export interface Registration {
  id: string;
  eventId: string;
  userId: string;
  answers: RegistrationAnswers;
  createdAt: string;
  updatedAt: string;
}

export interface EventComment {
  id: string;
  eventId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
}

export interface Reaction {
  eventId: string;
  userId: string;
  type: ReactionType;
  createdAt: string;
}

export interface DemoEvent {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  authorId: string;
  image: string | null;
  date: string | null;
  time: string | null;
  registrationEnabled: boolean;
  registrationLimit: number | null;
  registrationFields: RegistrationField[];
  status: EventStatus;
  moderationState: ModerationState;
  moderationNote: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  archivedAt: string | null;
  cancelReason: string | null;
  lastActivityAt: string;
}

export interface DemoNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  eventId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface AuditChange {
  field: string;
  from: string;
  to: string;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorLabel: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string | null;
  entityLabel: string;
  createdAt: string;
  changes: AuditChange[];
  result: AuditResult;
  details: string | null;
}

export interface DiscordRoleRule {
  id: string;
  label: string;
}

export interface PlatformSettings {
  communityName: string;
  timezone: string;
  discordGuildId: string;
  discordAllowedRoles: DiscordRoleRule[];
  discordBackgroundCheckEnabled: boolean;
  discordCheckIntervalMinutes: number;
  discordMaxRetries: number;
  discordRetryDelayMs: number;
}

export interface DemoState {
  version: number;
  activeUserId: string;
  users: DemoUser[];
  categories: Category[];
  events: DemoEvent[];
  registrations: Registration[];
  comments: EventComment[];
  reactions: Reaction[];
  notifications: DemoNotification[];
  auditLog: AuditEntry[];
  settings: PlatformSettings;
}

export interface EventInput {
  title: string;
  description: string;
  categoryId: string;
  image: string | null;
  date: string | null;
  time: string | null;
  registrationEnabled: boolean;
  registrationLimit: number | null;
  registrationFields: RegistrationField[];
}

export interface CategoryInput {
  id: string | null;
  name: string;
  description: string;
  memberCanCreate: boolean;
  memberCanPublish: boolean;
  moderationRequired: boolean;
}

export type DemoAction =
  | { type: "SET_ACTIVE_USER"; userId: string }
  | { type: "UPDATE_PROFILE"; bio: string }
  | { type: "SET_NOTIFICATIONS_ENABLED"; enabled: boolean }
  | { type: "MARK_NOTIFICATION_READ"; notificationId: string }
  | { type: "MARK_ALL_NOTIFICATIONS_READ" }
  | { type: "CREATE_EVENT"; input: EventInput; publish: boolean }
  | { type: "UPDATE_EVENT"; eventId: string; input: EventInput; publish: boolean }
  | {
      type: "MODERATE_EVENT";
      eventId: string;
      decision: "approve" | "reject";
      note?: string;
    }
  | {
      type: "CHANGE_EVENT_STATUS";
      eventId: string;
      status: "COMPLETED" | "CANCELLED" | "ARCHIVED";
      reason?: string;
    }
  | { type: "REGISTER_FOR_EVENT"; eventId: string; answers: RegistrationAnswers }
  | { type: "UPDATE_REGISTRATION"; registrationId: string; answers: RegistrationAnswers }
  | { type: "ADD_COMMENT"; eventId: string; body: string }
  | { type: "EDIT_COMMENT"; commentId: string; body: string }
  | { type: "DELETE_COMMENT"; commentId: string }
  | { type: "SET_REACTION"; eventId: string; reaction: ReactionType }
  | { type: "SET_USER_ROLE"; userId: string; role: Role }
  | { type: "UPSERT_CATEGORY"; category: CategoryInput }
  | { type: "UPDATE_SETTINGS"; patch: Partial<PlatformSettings> };

export interface DemoError {
  code: string;
  message: string;
}

export type DemoActionResult =
  | { ok: true; state: DemoState }
  | { ok: false; error: DemoError };
