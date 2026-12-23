"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronUp,
  ClipboardList,
  Clock,
  MessageSquare,
  Pencil,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Textarea } from "@/components/ui/Form";
import { ReactionBar } from "@/components/events/ReactionBar";
import {
  canEditEvent,
  canManageRegistrations,
  canModerateEvent,
  canReactOrComment,
  canRegisterForEvent,
  canTransitionStatus,
  getAllowedNextStatuses,
} from "@/demo/permissions";
import {
  findUser,
  getActiveUser,
  getEventComments,
  getEventRegistrations,
} from "@/shared/selectors";
import {
  formatAnswer,
  formatEventDate,
  formatRelativeTime,
  formatTimestamp,
} from "@/shared/format";
import type { DemoEvent } from "@/demo/types";

export function EventExpanded({
  event,
  onOpenRegistration,
  onOpenComments,
  onOpenApplications,
  onCollapse,
}: {
  event: DemoEvent;
  onOpenRegistration: (eventId: string) => void;
  onOpenComments: (eventId: string, focusComposer?: boolean) => void;
  onOpenApplications: (eventId: string) => void;
  onCollapse: () => void;
}) {
  const { state, run } = useDemo();
  const { toast } = useToast();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [confirmStatus, setConfirmStatus] = useState<"COMPLETED" | "ARCHIVED" | null>(null);

  if (!state) return null;
  const user = getActiveUser(state);
  const category = state.categories.find((candidate) => candidate.id === event.categoryId);
  const author = findUser(state, event.authorId);
  const registrations = getEventRegistrations(state, event.id);
  const comments = getEventComments(state, event.id);
  const recentComments = comments.slice(-2);

  const registrationCount = registrations.length;
  const limit = event.registrationLimit;
  const isFull = limit !== null && registrationCount >= limit;
  const remaining = limit !== null ? Math.max(0, limit - registrationCount) : null;
  const myRegistration = registrations.find((registration) => registration.userId === user.id) ?? null;
  const canSubmitRegistration = canRegisterForEvent(user, event) && !myRegistration && !isFull;

  const canEdit = canEditEvent(user, event);
  const canSeeApplications = canManageRegistrations(user, event) && event.registrationEnabled;
  const canModerate = canModerateEvent(user, event);
  const nextStatuses = getAllowedNextStatuses(event).filter((status) =>
    canTransitionStatus(user, event, status),
  );
  const commentsAllowed = canReactOrComment(user, event);

  let registerLabel = "Зарегистрироваться";
  if (myRegistration) {
    registerLabel = "Вы уже зарегистрированы";
  } else if (isFull) {
    registerLabel = "Мест не осталось";
  } else if (!canRegisterForEvent(user, event)) {
    if (event.status === "DRAFT") {
      registerLabel =
        event.moderationState === "PENDING" ? "Регистрация после модерации" : "Регистрация после публикации";
    } else if (event.status === "COMPLETED") {
      registerLabel = "Ивент завершён";
    } else if (event.status === "CANCELLED") {
      registerLabel = "Ивент отменён";
    } else if (event.status === "ARCHIVED") {
      registerLabel = "Ивент в архиве";
    } else {
      registerLabel = "Регистрация недоступна";
    }
  }

  const handleApprove = async () => {
    if (busyAction) return;
    setBusyAction("approve");
    const result = await run({
      type: "MODERATE_EVENT",
      eventId: event.id,
      decision: "approve",
    });
    setBusyAction(null);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Ивент одобрен и опубликован",
        description: `«${event.title}» теперь виден участникам.`,
      });
    }
  };

  const handleReject = async () => {
    if (busyAction) return;
    const note = rejectNote.trim();
    if (note.length > 300) return;
    setBusyAction("reject");
    const result = await run({
      type: "MODERATE_EVENT",
      eventId: event.id,
      decision: "reject",
      note: note || undefined,
    });
    setBusyAction(null);
    if (result.ok) {
      setRejectOpen(false);
      setRejectNote("");
      toast({
        tone: "success",
        title: "Ивент отклонён",
        description: "Автор получил уведомление с комментарием.",
      });
    }
  };

  const changeStatus = async (
    status: "COMPLETED" | "CANCELLED" | "ARCHIVED",
    reason?: string,
  ): Promise<boolean> => {
    if (busyAction) return false;
    setBusyAction(`status-${status}`);
    const result = await run({
      type: "CHANGE_EVENT_STATUS",
      eventId: event.id,
      status,
      reason,
    });
    setBusyAction(null);
    if (!result.ok) return false;
    if (status === "COMPLETED") {
      toast({ tone: "success", title: "Ивент завершён", description: "Участники получили уведомление." });
    } else if (status === "CANCELLED") {
      toast({ tone: "success", title: "Ивент отменён", description: "Участники с заявками получили уведомление." });
    } else {
      toast({ tone: "success", title: "Ивент перемещён в архив" });
    }
    return true;
  };

  const handleCancel = async () => {
    const reason = cancelReason.trim();
    if (reason.length > 300) return;
    const ok = await changeStatus("CANCELLED", reason || undefined);
    if (ok) {
      setCancelOpen(false);
      setCancelReason("");
    }
  };

  const hasActions = canEdit || canSeeApplications || nextStatuses.length > 0;

  return (
    <>
      <div
        id={`event-panel-${event.id}`}
        role="region"
        aria-label={`Подробности ивента «${event.title}»`}
        className="border-t border-line bg-panel px-4 pb-5 pt-5 animate-expand-in sm:px-5"
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_296px]">
          <div className="min-w-0 space-y-5">
            {event.status === "DRAFT" && event.moderationState === "PENDING" ? (
              <div className="flex flex-col gap-3 rounded-[12px] border border-warn/30 bg-warn-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 flex-shrink-0 text-warn" aria-hidden />
                  <div>
                    <p className="text-[13.5px] font-semibold leading-5 text-ink">Ивент на модерации</p>
                    <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                      {canModerate
                        ? "Проверьте описание и примите решение — до этого ивент видят только автор и администраторы."
                        : "Ивент видят только автор и администраторы. Публикация произойдёт после одобрения."}
                    </p>
                  </div>
                </div>
                {canModerate ? (
                  <div className="flex flex-shrink-0 flex-wrap gap-2 pl-6 sm:pl-0">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={busyAction === "approve"}
                      disabled={busyAction !== null}
                      onClick={() => void handleApprove()}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                      Одобрить
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => {
                        setRejectNote("");
                        setRejectOpen(true);
                      }}
                    >
                      Отклонить
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {event.status === "DRAFT" && event.moderationState === "REJECTED" ? (
              <div className="rounded-[12px] border border-danger/30 bg-danger-soft px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
                  <div>
                    <p className="text-[13.5px] font-semibold leading-5 text-ink">Ивент отклонён модератором</p>
                    <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                      {event.moderationNote
                        ? `Комментарий: ${event.moderationNote}`
                        : "Исправьте описание и отправьте ивент на модерацию снова."}
                    </p>
                    {canEdit ? (
                      <p className="mt-1 text-[12.5px] leading-[18px] text-muted">
                        Откройте редактирование, исправьте замечания и отправьте ивент повторно.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {event.status === "CANCELLED" ? (
              <div className="rounded-[12px] border border-line bg-subtle px-4 py-3">
                <p className="text-[13.5px] font-semibold leading-5 text-ink">Ивент отменён</p>
                <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                  {event.cancelReason
                    ? `Причина: ${event.cancelReason}`
                    : "Организатор отменил ивент. Следите за новыми анонсами."}
                </p>
              </div>
            ) : null}

            {event.status === "ARCHIVED" ? (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-line bg-subtle px-4 py-3">
                <Archive className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
                <p className="text-[12.5px] leading-[18px] text-muted">
                  Ивент в архиве. Комментарии, реакции и регистрация недоступны — карточка открыта только для чтения.
                </p>
              </div>
            ) : null}

            <section aria-label="Описание ивента">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">Описание</h3>
              <div className="mt-2 whitespace-pre-line break-words text-[14.5px] leading-7 text-ink">
                {event.description}
              </div>
            </section>

            <section aria-label="Обсуждение" className="border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                  Обсуждение{" "}
                  <span className="ml-0.5 font-medium normal-case tracking-normal text-muted">
                    · {comments.length}
                  </span>
                </h3>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<MessageSquare className="h-3.5 w-3.5" aria-hidden />}
                  onClick={() => onOpenComments(event.id, comments.length === 0)}
                >
                  {comments.length === 0 ? "Написать комментарий" : "Все комментарии"}
                </Button>
              </div>

              {recentComments.length === 0 ? (
                <p className="mt-3 rounded-[10px] border border-dashed border-line px-4 py-3 text-[13px] leading-5 text-muted">
                  {commentsAllowed
                    ? "Комментариев пока нет. Начните обсуждение первым — задайте вопрос организатору."
                    : "Комментариев пока нет."}
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {recentComments.map((comment) => {
                    const commentAuthor = findUser(state, comment.authorId);
                    const name = commentAuthor?.displayName ?? "Неизвестный участник";
                    return (
                      <div key={comment.id} className="flex items-start gap-2.5">
                        <Avatar name={name} color={commentAuthor?.avatarColor ?? "#8b9cf7"} size="sm" />
                        <div className="min-w-0 flex-1 rounded-[10px] border border-line bg-elevated px-3 py-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px]">
                            <span className="font-semibold text-ink">{name}</span>
                            {comment.authorId === event.authorId ? (
                              <Badge tone="accent">Организатор</Badge>
                            ) : null}
                            <span className="text-[11.5px] text-faint">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-[13px] leading-5 text-muted">
                            {comment.body}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  {commentsAllowed ? (
                    <button
                      type="button"
                      onClick={() => onOpenComments(event.id, true)}
                      className="rounded-md px-1 py-0.5 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
                    >
                      Написать комментарий
                    </button>
                  ) : null}
                </div>
              )}
            </section>

            <div className="pt-0.5">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<ChevronUp className="h-4 w-4" aria-hidden />}
                onClick={onCollapse}
              >
                Свернуть
              </Button>
            </div>
          </div>

          <aside className="min-w-0 space-y-4 lg:border-l lg:border-line lg:pl-5">
            <section aria-label="Регистрация" className="rounded-[12px] border border-line bg-elevated p-3.5">
              {event.registrationEnabled ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                      Регистрация
                    </h3>
                    <span className="text-[13.5px] font-semibold tabular-nums text-ink">
                      {registrationCount}
                      {limit !== null ? ` / ${limit}` : ""}
                    </span>
                  </div>
                  {limit !== null ? (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle" aria-hidden>
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, Math.round((registrationCount / limit) * 100))}%`,
                        }}
                      />
                    </div>
                  ) : null}
                  <p className="mt-1.5 text-[12px] leading-4 text-faint">
                    {limit !== null
                      ? remaining !== null && remaining > 0
                        ? `Свободно мест: ${remaining}`
                        : "Свободных мест не осталось"
                      : "Количество участников не ограничено"}
                  </p>

                  {myRegistration ? (
                    <div className="mt-3 rounded-[10px] border border-accent/25 bg-accent-soft px-3 py-2.5">
                      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
                        Вы записаны
                      </p>
                      {event.registrationFields.length > 0 ? (
                        <dl className="scrollbar-slim mt-2 max-h-[150px] space-y-1 overflow-y-auto pr-1 text-[12px] leading-4">
                          {event.registrationFields.map((field) => (
                            <div key={field.id} className="flex gap-2">
                              <dt className="flex-shrink-0 text-faint">{field.label}:</dt>
                              <dd className="min-w-0 break-words text-muted">
                                {formatAnswer(field, myRegistration.answers[field.id])}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                      <p className="mt-2 text-[11.5px] leading-4 text-faint">
                        Изменять ответы может только организатор.
                      </p>
                    </div>
                  ) : null}

                  <Button
                    variant={canSubmitRegistration ? "primary" : "secondary"}
                    className="mt-3 w-full"
                    disabled={!canSubmitRegistration}
                    onClick={() => onOpenRegistration(event.id)}
                  >
                    {registerLabel}
                  </Button>
                </>
              ) : (
                <>
                  <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Регистрация
                  </h3>
                  <p className="mt-2 text-[13px] leading-5 text-muted">
                    Регистрация не проводится — свободный вход.
                  </p>
                  <p className="mt-1 text-[12px] leading-4 text-faint">
                    Просто приходите в голосовой канал к началу ивента.
                  </p>
                </>
              )}
            </section>

            <section aria-label="Реакции" className="rounded-[12px] border border-line bg-elevated p-3.5">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                Реакции
              </h3>
              <div className="mt-2.5">
                <ReactionBar event={event} />
              </div>
              <p className="mt-2 text-[11.5px] leading-4 text-faint">
                Одна реакция от участника: нажмите на другой эмодзи, чтобы сменить, или на выбранный, чтобы убрать.
              </p>
            </section>

            <section aria-label="Детали ивента" className="rounded-[12px] border border-line bg-elevated p-3.5">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-faint">Детали</h3>
              <dl className="mt-2.5 space-y-2 text-[12.5px] leading-[18px]">
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex-shrink-0 text-faint">Организатор</dt>
                  <dd className="flex min-w-0 items-center gap-1.5 text-right text-ink">
                    {author ? (
                      <>
                        <Avatar name={author.displayName} color={author.avatarColor} size="xs" />
                        <span className="truncate">{author.displayName}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex-shrink-0 text-faint">Категория</dt>
                  <dd className="min-w-0 break-words text-right text-muted">{category?.name ?? "—"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex-shrink-0 text-faint">Дата и время</dt>
                  <dd className="min-w-0 break-words text-right text-muted">
                    {formatEventDate(event.date, event.time)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex-shrink-0 text-faint">Создан</dt>
                  <dd className="whitespace-nowrap text-right text-muted">
                    {formatTimestamp(event.createdAt, false)}
                  </dd>
                </div>
                {event.publishedAt ? (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="flex-shrink-0 text-faint">Опубликован</dt>
                    <dd className="whitespace-nowrap text-right text-muted">
                      {formatTimestamp(event.publishedAt, false)}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex-shrink-0 text-faint">Активность</dt>
                  <dd className="min-w-0 break-words text-right text-muted">
                    {formatRelativeTime(event.lastActivityAt)}
                  </dd>
                </div>
              </dl>
            </section>

            {hasActions ? (
              <section aria-label="Действия с ивентом" className="flex flex-wrap gap-2">
                {canEdit ? (
                  <Link
                    href={`/events/${event.id}/edit`}
                    className={buttonClasses("secondary", "sm")}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Редактировать
                  </Link>
                ) : null}
                {canSeeApplications ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<ClipboardList className="h-3.5 w-3.5" aria-hidden />}
                    onClick={() => onOpenApplications(event.id)}
                  >
                    Заявки · {registrationCount}
                  </Button>
                ) : null}
                {nextStatuses.includes("COMPLETED") ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
                    disabled={busyAction !== null}
                    onClick={() => setConfirmStatus("COMPLETED")}
                  >
                    Завершить
                  </Button>
                ) : null}
                {nextStatuses.includes("CANCELLED") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<XCircle className="h-3.5 w-3.5" aria-hidden />}
                    disabled={busyAction !== null}
                    onClick={() => {
                      setCancelReason("");
                      setCancelOpen(true);
                    }}
                  >
                    Отменить
                  </Button>
                ) : null}
                {nextStatuses.includes("ARCHIVED") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Archive className="h-3.5 w-3.5" aria-hidden />}
                    disabled={busyAction !== null}
                    onClick={() => setConfirmStatus("ARCHIVED")}
                  >
                    В архив
                  </Button>
                ) : null}
              </section>
            ) : null}
          </aside>
        </div>
      </div>

      <Modal
        open={rejectOpen}
        onClose={() => {
          if (busyAction !== "reject") setRejectOpen(false);
        }}
        title="Отклонить ивент?"
        description={`«${event.title}» вернётся автору в черновик с пометкой «Отклонён».`}
        size="md"
        hideClose={busyAction === "reject"}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setRejectOpen(false)}
              disabled={busyAction === "reject"}
            >
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={busyAction === "reject"}
              onClick={() => void handleReject()}
            >
              Отклонить ивент
            </Button>
          </>
        }
      >
        <Field
          label="Комментарий для автора"
          htmlFor={`reject-note-${event.id}`}
          optionalLabel
          hint="До 300 символов. Автор увидит комментарий в уведомлении и на карточке ивента."
        >
          <Textarea
            id={`reject-note-${event.id}`}
            data-autofocus
            rows={3}
            maxLength={300}
            value={rejectNote}
            placeholder="Например: добавьте правила участия и уберите лишние ссылки"
            onChange={(event_) => setRejectNote(event_.target.value)}
          />
        </Field>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => {
          if (busyAction !== "status-CANCELLED") setCancelOpen(false);
        }}
        title="Отменить ивент?"
        description={`«${event.title}» получит статус «Отменён», регистрация закроется. Участники с заявками получат уведомление.`}
        size="md"
        hideClose={busyAction === "status-CANCELLED"}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setCancelOpen(false)}
              disabled={busyAction === "status-CANCELLED"}
            >
              Не отменять
            </Button>
            <Button
              variant="danger"
              loading={busyAction === "status-CANCELLED"}
              onClick={() => void handleCancel()}
            >
              Отменить ивент
            </Button>
          </>
        }
      >
        <Field
          label="Причина отмены"
          htmlFor={`cancel-reason-${event.id}`}
          optionalLabel
          hint="До 300 символов. Причина появится на карточке и в уведомлении участникам."
        >
          <Textarea
            id={`cancel-reason-${event.id}`}
            data-autofocus
            rows={3}
            maxLength={300}
            value={cancelReason}
            placeholder="Например: не набралось достаточно участников"
            onChange={(event_) => setCancelReason(event_.target.value)}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={confirmStatus === "COMPLETED"}
        onClose={() => {
          if (busyAction === null) setConfirmStatus(null);
        }}
        onConfirm={async () => {
          const ok = await changeStatus("COMPLETED");
          if (ok) setConfirmStatus(null);
        }}
        title="Завершить ивент?"
        description={`«${event.title}» получит статус «Завершён». Регистрация закроется, участники получат уведомление.`}
        confirmLabel="Завершить"
        loading={busyAction === "status-COMPLETED"}
      />

      <ConfirmDialog
        open={confirmStatus === "ARCHIVED"}
        onClose={() => {
          if (busyAction === null) setConfirmStatus(null);
        }}
        onConfirm={async () => {
          const ok = await changeStatus("ARCHIVED");
          if (ok) setConfirmStatus(null);
        }}
        title="Переместить ивент в архив?"
        description={`«${event.title}» станет доступен только для чтения: комментарии, реакции и регистрация будут недоступны.`}
        confirmLabel="В архив"
        loading={busyAction === "status-ARCHIVED"}
      />
    </>
  );
}
