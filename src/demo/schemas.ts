import { z } from "zod";

const roleSchema = z.enum(["OWNER", "ADMIN", "MEMBER"]);
const fieldTypeSchema = z.enum([
  "SHORT_TEXT",
  "LONG_TEXT",
  "NUMBER",
  "SELECT",
  "RADIO",
  "CHECKBOXES",
  "YES_NO",
  "DISCORD_AUTOFILL",
]);
const reactionTypeSchema = z.enum(["like", "fire", "celebrate", "heart", "eyes"]);

const registrationFieldSchema = z.object({
  id: z.string().max(80),
  label: z.string().max(200),
  type: fieldTypeSchema,
  required: z.boolean(),
  options: z.array(z.string().max(200)).optional(),
  autofill: z.enum(["username", "displayName"]).optional(),
});

const eventInputSchema = z.object({
  title: z.string().max(500),
  description: z.string().max(20000),
  categoryId: z.string().max(80),
  image: z.string().max(300).nullable(),
  date: z.string().max(20).nullable(),
  time: z.string().max(10).nullable(),
  registrationEnabled: z.boolean(),
  registrationLimit: z.number().nullable(),
  registrationFields: z.array(registrationFieldSchema).max(100),
});

const answerValueSchema = z.union([
  z.string().max(5000),
  z.number(),
  z.boolean(),
  z.array(z.string().max(200)).max(50),
  z.null(),
]);
const answersSchema = z.record(z.string().max(80), answerValueSchema);

const categoryInputSchema = z.object({
  id: z.string().max(80).nullable(),
  name: z.string().max(200),
  description: z.string().max(1000),
  memberCanCreate: z.boolean(),
  memberCanPublish: z.boolean(),
  moderationRequired: z.boolean(),
});

const settingsPatchSchema = z
  .object({
    communityName: z.string().max(200).optional(),
    timezone: z.string().max(80).optional(),
    discordGuildId: z.string().max(40).optional(),
    discordAllowedRoles: z
      .array(z.object({ id: z.string().max(40), label: z.string().max(200) }))
      .max(50)
      .optional(),
    discordBackgroundCheckEnabled: z.boolean().optional(),
    discordCheckIntervalMinutes: z.number().optional(),
    discordMaxRetries: z.number().optional(),
    discordRetryDelayMs: z.number().optional(),
  })
  .strict();

export const demoActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SET_ACTIVE_USER"), userId: z.string().max(80) }),
  z.object({ type: z.literal("UPDATE_PROFILE"), bio: z.string().max(1000) }),
  z.object({ type: z.literal("SET_NOTIFICATIONS_ENABLED"), enabled: z.boolean() }),
  z.object({ type: z.literal("MARK_NOTIFICATION_READ"), notificationId: z.string().max(120) }),
  z.object({ type: z.literal("MARK_ALL_NOTIFICATIONS_READ") }),
  z.object({ type: z.literal("CREATE_EVENT"), input: eventInputSchema, publish: z.boolean() }),
  z.object({
    type: z.literal("UPDATE_EVENT"),
    eventId: z.string().max(80),
    input: eventInputSchema,
    publish: z.boolean(),
  }),
  z.object({
    type: z.literal("MODERATE_EVENT"),
    eventId: z.string().max(80),
    decision: z.enum(["approve", "reject"]),
    note: z.string().max(1000).optional(),
  }),
  z.object({
    type: z.literal("CHANGE_EVENT_STATUS"),
    eventId: z.string().max(80),
    status: z.enum(["COMPLETED", "CANCELLED", "ARCHIVED"]),
    reason: z.string().max(1000).optional(),
  }),
  z.object({ type: z.literal("REGISTER_FOR_EVENT"), eventId: z.string().max(80), answers: answersSchema }),
  z.object({
    type: z.literal("UPDATE_REGISTRATION"),
    registrationId: z.string().max(80),
    answers: answersSchema,
  }),
  z.object({ type: z.literal("ADD_COMMENT"), eventId: z.string().max(80), body: z.string().max(5000) }),
  z.object({ type: z.literal("EDIT_COMMENT"), commentId: z.string().max(80), body: z.string().max(5000) }),
  z.object({ type: z.literal("DELETE_COMMENT"), commentId: z.string().max(80) }),
  z.object({ type: z.literal("SET_REACTION"), eventId: z.string().max(80), reaction: reactionTypeSchema }),
  z.object({ type: z.literal("SET_USER_ROLE"), userId: z.string().max(80), role: roleSchema }),
  z.object({ type: z.literal("UPSERT_CATEGORY"), category: categoryInputSchema }),
  z.object({ type: z.literal("UPDATE_SETTINGS"), patch: settingsPatchSchema }),
]);
