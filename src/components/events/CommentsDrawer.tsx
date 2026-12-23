"use client";

import { useRef, useState } from "react";
import { MessageSquare, Pencil, Send, Trash2 } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { RoleBadge } from "@/components/ui/StatusBadges";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { clsx } from "clsx";
import {
  canDeleteComment,
  canEditComment,
  canReactOrComment,
  isAdminOrOwner,
} from "@/demo/permissions";
import {
  findUser,
  getActiveUser,
  getEventComments,
} from "@/shared/selectors";
import { formatRelativeTime, formatTimestamp } from "@/shared/format";
import type { DemoEvent, EventComment } from "@/demo/types";

export function CommentsDrawer({
  event,
  focusComposer,
  onClose,
}: {
  event: DemoEvent;
  focusComposer: boolean;
  onClose: () => void;
}) {
  const { state, run } = useDemo();
  const { toast } = useToast();
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EventComment | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!state) return null;
  const user = getActiveUser(state);
  const comments = getEventComments(state, event.id);
  const canWrite = canReactOrComment(user, event);
  const overLimit = draft.length > 1000;

  const submitDraft = async () => {
    if (submitting) return;
    const body = draft.trim();
    if (!body) {
      setDraftError("Комментарий не может быть пустым.");
      return;
    }
    if (body.length > 1000) {
      setDraftError("Комментарий не должен превышать 1000 символов.");
      return;
    }
    setDraftError(null);
    setSubmitting(true);
    const result = await run({ type: "ADD_COMMENT", eventId: event.id, body });
    setSubmitting(false);
    if (result.ok) {
      setDraft("");
    }
  };

  const startEdit = (comment: EventComment) => {
    setEditingId(comment.id);
    setEditBody(comment.body);
    setEditError(null);
  };

  const saveEdit = async (comment: EventComment) => {
    if (savingEdit) return;
    const body = editBody.trim();
    if (!body) {
      setEditError("Комментарий не может быть пустым.");
      return;
    }
    if (body.length > 1000) {
      setEditError("Комментарий не должен превышать 1000 символов.");
      return;
    }
    setEditError(null);
    setSavingEdit(true);
    const result = await run({ type: "EDIT_COMMENT", commentId: comment.id, body });
    setSavingEdit(false);
    if (result.ok) {
      setEditingId(null);
      toast({ tone: "success", title: "Комментарий обновлён" });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const target = deleteTarget;
    const result = await run({ type: "DELETE_COMMENT", commentId: target.id });
    setDeleting(false);
    if (result.ok) {
      setDeleteTarget(null);
      if (editingId === target.id) setEditingId(null);
      const targetAuthor = findUser(state, target.authorId);
      toast({
        tone: "success",
        title: "Комментарий удалён",
        description:
          target.authorId !== user.id
            ? `Комментарий ${targetAuthor?.displayName ?? "участника"} удалён модератором.`
            : undefined,
      });
    }
  };

  return (
    <>
      <Drawer
        open
        onClose={() => {
          if (!submitting && !savingEdit && !deleting) onClose();
        }}
        title="Комментарии"
        description={event.title}
        width="md"
        headerExtra={<Badge tone="neutral">{comments.length}</Badge>}
        footer={
          canWrite ? (
            <div>
              <label htmlFor="comment-composer" className="sr-only">
                Новый комментарий
              </label>
              <textarea
                ref={composerRef}
                id="comment-composer"
                data-autofocus={focusComposer ? "" : undefined}
                className="input min-h-[76px]"
                rows={2}
                value={draft}
                placeholder="Написать комментарий…"
                aria-invalid={draftError || overLimit ? true : undefined}
                aria-describedby={draftError || overLimit ? "comment-composer-error" : "comment-composer-hint"}
                onChange={(event_) => {
                  setDraft(event_.target.value);
                  if (draftError) setDraftError(null);
                }}
                onKeyDown={(event_) => {
                  if ((event_.ctrlKey || event_.metaKey) && event_.key === "Enter") {
                    event_.preventDefault();
                    void submitDraft();
                  }
                }}
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="min-w-0 text-[12px] leading-4">
                  {draftError || overLimit ? (
                    <p id="comment-composer-error" className="text-danger" role="alert">
                      {draftError ?? "Комментарий не должен превышать 1000 символов."}
                    </p>
                  ) : (
                    <p id="comment-composer-hint" className="text-faint">
                      Ctrl + Enter — отправить
                    </p>
                  )}
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <span
                    className={clsx(
                      "text-[12px] tabular-nums",
                      overLimit ? "font-medium text-danger" : "text-faint",
                    )}
                  >
                    {draft.length} / 1000
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={submitting}
                    disabled={!draft.trim() || overLimit}
                    leftIcon={<Send className="h-3.5 w-3.5" aria-hidden />}
                    onClick={() => void submitDraft()}
                  >
                    Отправить
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[12.5px] text-faint">
              {event.status === "ARCHIVED"
                ? "Ивент в архиве — комментарии доступны только для чтения."
                : "Комментирование недоступно для вашей роли."}
            </p>
          )
        }
      >
        {comments.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="Комментариев пока нет"
            description="Начните обсуждение — задайте вопрос организатору или поделитесь планами."
            compact
            className="m-4"
          />
        ) : (
          <div className="divide-y divide-line">
            {comments.map((comment) => {
              const author = findUser(state, comment.authorId);
              const authorName = author?.displayName ?? "Неизвестный участник";
              const isOrganizer = comment.authorId === event.authorId;
              const canEdit = canEditComment(user, event, comment);
              const canDelete = canDeleteComment(user, event, comment);
              const isEditing = editingId === comment.id;
              const editOver = editBody.length > 1000;

              return (
                <article key={comment.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={authorName} color={author?.avatarColor ?? "#8b9cf7"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[13px] font-semibold text-ink">{authorName}</span>
                        {isOrganizer ? <Badge tone="accent">Организатор</Badge> : null}
                        {!isOrganizer && author && author.role !== "MEMBER" ? (
                          <RoleBadge role={author.role} />
                        ) : null}
                        <span
                          className="text-[11.5px] text-faint"
                          title={formatTimestamp(comment.createdAt)}
                        >
                          {formatRelativeTime(comment.createdAt)}
                        </span>
                        {comment.editedAt ? (
                          <span
                            className="text-[11.5px] text-faint"
                            title={`Изменён ${formatTimestamp(comment.editedAt)}`}
                          >
                            · изменён
                          </span>
                        ) : null}
                      </div>

                      {isEditing ? (
                        <div className="mt-2">
                          <label htmlFor={`edit-comment-${comment.id}`} className="sr-only">
                            Редактировать комментарий
                          </label>
                          <textarea
                            id={`edit-comment-${comment.id}`}
                            data-autofocus
                            className="input min-h-[84px]"
                            rows={3}
                            value={editBody}
                            aria-invalid={editError || editOver ? true : undefined}
                            aria-describedby={editError || editOver ? `edit-comment-${comment.id}-error` : undefined}
                            onChange={(event_) => {
                              setEditBody(event_.target.value);
                              if (editError) setEditError(null);
                            }}
                          />
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span
                              id={`edit-comment-${comment.id}-error`}
                              className={clsx(
                                "text-[12px] leading-4",
                                editError || editOver ? "text-danger" : "text-faint",
                              )}
                              role={editError || editOver ? "alert" : undefined}
                            >
                              {editError ?? (editOver ? "Не более 1000 символов." : `${editBody.length} / 1000`)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={savingEdit}
                                onClick={() => {
                                  setEditingId(null);
                                  setEditError(null);
                                }}
                              >
                                Отмена
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                loading={savingEdit}
                                disabled={!editBody.trim() || editOver}
                                onClick={() => void saveEdit(comment)}
                              >
                                Сохранить
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-6 text-ink">
                            {comment.body}
                          </p>
                          {canEdit || canDelete ? (
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {canEdit ? (
                                <button
                                  type="button"
                                  onClick={() => startEdit(comment)}
                                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                                  Изменить
                                </button>
                              ) : null}
                              {canDelete ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(comment)}
                                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                  Удалить
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        title="Удалить комментарий?"
        description={
          deleteTarget
            ? `Комментарий ${findUser(state, deleteTarget.authorId)?.displayName ?? "участника"} будет удалён без возможности восстановления.${
                deleteTarget.authorId !== user.id && isAdminOrOwner(user)
                  ? " Действие попадёт в журнал аудита."
                  : ""
              }`
            : undefined
        }
        confirmLabel="Удалить"
        tone="danger"
        loading={deleting}
      >
        {deleteTarget ? (
          <p className="line-clamp-3 rounded-[10px] border border-line bg-subtle px-3 py-2 text-[13px] leading-5 text-muted">
            {deleteTarget.body}
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
