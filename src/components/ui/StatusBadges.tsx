import { clsx } from "clsx";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { MODERATION_LABELS, ROLE_LABELS, STATUS_LABELS } from "@/shared/constants";
import type { EventStatus, ModerationState, Role } from "@/demo/types";

const STATUS_TONES: Record<EventStatus, BadgeTone> = {
  DRAFT: "neutral",
  PUBLISHED: "accent",
  COMPLETED: "info",
  CANCELLED: "danger",
  ARCHIVED: "outline",
};

export function StatusBadge({ status, className }: { status: EventStatus; className?: string }) {
  return (
    <Badge tone={STATUS_TONES[status]} className={className}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

const MODERATION_TONES: Record<ModerationState, BadgeTone> = {
  NONE: "neutral",
  PENDING: "warn",
  APPROVED: "accent",
  REJECTED: "danger",
};

export function ModerationBadge({
  state,
  className,
}: {
  state: ModerationState;
  className?: string;
}) {
  if (state === "NONE" || !MODERATION_LABELS[state]) return null;
  return (
    <Badge tone={MODERATION_TONES[state]} className={className}>
      {MODERATION_LABELS[state]}
    </Badge>
  );
}

const ROLE_TONES: Record<Role, BadgeTone> = {
  OWNER: "accent",
  ADMIN: "info",
  MEMBER: "neutral",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge tone={ROLE_TONES[role]} className={clsx("shrink-0", className)}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}
