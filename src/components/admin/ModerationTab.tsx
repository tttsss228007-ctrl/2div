"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  Eye,
  ShieldCheck,
  X,
} from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { EventCover } from "@/components/events/EventCover";
import {
  getActiveUser,
  getCategoryName,
  getPendingEvents,
  findUser,
} from "@/shared/selectors";
import { formatEventDateShort, formatRelativeTime, truncate } from "@/shared/format";
import type { DemoEvent, DemoState } from "@/demo/types";

export function ModerationTab({ state }: { state: DemoState }) {
  const { run } = useDemo();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<DemoEvent | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [rejectingBusy, setRejectingBusy] = useState(false);

  const pending = getPendingEvents(state).sort(
    (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
  );
  const user = getActiveUser(state);

  const handleApprove = async (event: DemoEvent) => {
    if (busyId) return;
    setBusyId(event.id);
    const result = await run(
      { type: "MODERATE_EVENT", eventId: event.id, decision: "approve" },
      { silent: true },
    );
    setBusyId(null);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Ивент одобрен и опубликован",
        description: `«${event.title}» уже в афише сообщества. Автор получил уведомление.`,
      });
    } else {
      toast({ tone: "danger", title: "Не удалось одобрить ивент", description: result.error.message });
    }
  };

  const openReject = (event: DemoEvent) => {
    setRejecting(event);
    setNote("");
    setNoteError(null);
  };

  const closeReject = () => {
    if (rejectingBusy) return;
    setRejecting(null);
    setNote("");
    setNoteError(null);
  };

  const handleReject = async () => {
    if (!rejecting || rejectingBusy) return;
    const trimmed = note.trim();
    if (trimmed.length > 300) {
      setNoteError("Комментарий к отклонению — не более 300 символов.");
      return;
    }
    setRejectingBusy(true);
    const result = await run(
      { type: "MODERATE_EVENT", eventId: rejecting.id, decision: "reject", note: trimmed },
      { silent: true },
    );
    setRejectingBusy(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Ивент отклонён",
        description: "Автор увидит причину в карточке ивента и в уведомлениях.",
      });
      setRejecting(null);
      setNote("");
      setNoteError(null);
    } else {
      setNoteError(result.error.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Очередь модерации</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            Ивенты, отправленные участниками на проверку. После одобрения ивент сразу появляется в
            афише.
          </p>
        </div>
        <Badge tone={pending.length > 0 ? "warn" : "neutral"}>
          {pending.length > 0 ? `Ожидают решения: ${pending.length}` : "Очередь пуста"}
        </Badge>
      </div>

      {pending.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="На модерации ничего нет"
          description="Когда участник отправит ивент на проверку, он появится здесь. Новые заявки приходят с уведомлением."
        />
      ) : (
        <ul className="space-y-3">
          {pending.map((event) => {
            const author = findUser(state, event.authorId);
            const isOwn = event.authorId === user.id;
            return (
              <li key={event.id} className="card overflow-hidden">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                  <div className="h-[132px] w-full flex-shrink-0 overflow-hidden rounded-[10px] border border-line bg-subtle sm:h-[112px] sm:w-[176px]">
                    <EventCover src={event.image} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="outline">{getCategoryName(state, event.categoryId)}</Badge>
                      <Badge tone="warn">
                        <Clock className="mr-1 h-3 w-3" aria-hidden />
                        На модерации
                      </Badge>
                      {isOwn ? <Badge tone="info">Ваш ивент</Badge> : null}
                    </div>

                    <h3 className="mt-1.5 text-[16px] font-semibold leading-6 tracking-[-0.015em] text-ink">
                      {event.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] leading-[19px] text-muted">
                      {truncate(event.description.replace(/\s+/g, " "), 260)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
                      {author ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={author.displayName} color={author.avatarColor} size="xs" />
                          <span className="font-medium text-ink">{author.displayName}</span>
                          <span className="text-faint">@{author.username}</span>
                        </span>
                      ) : null}
                      <span>{formatEventDateShort(event.date, event.time)}</span>
                      <span>
                        {event.registrationEnabled
                          ? event.registrationLimit !== null
                            ? `Лимит: ${event.registrationLimit}`
                            : "Без лимита"
                          : "Свободный вход"}
                      </span>
                      <span>
                        {event.registrationEnabled
                          ? `Полей формы: ${event.registrationFields.length}`
                          : "Регистрация выключена"}
                      </span>
                      <span className="text-faint">
                        Отправлен {formatRelativeTime(event.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-shrink-0 flex-wrap items-start gap-2 sm:flex-col">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={busyId === event.id}
                      disabled={busyId !== null || rejectingBusy}
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden />}
                      onClick={() => void handleApprove(event)}
                    >
                      Одобрить
                    </Button>
                    <Button
                      variant="danger-ghost"
                      size="sm"
                      disabled={busyId !== null || rejectingBusy}
                      leftIcon={<X className="h-3.5 w-3.5" aria-hidden />}
                      onClick={() => openReject(event)}
                    >
                      Отклонить
                    </Button>
                    <Link
                      href={`/events?event=${event.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-ctl px-2.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden />
                      Карточка
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={rejecting !== null}
        onClose={closeReject}
        title="Отклонить ивент"
        description={
          rejecting
            ? `«${rejecting.title}» вернётся автору в черновики со статусом «Отклонён».`
            : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={closeReject} disabled={rejectingBusy}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={rejectingBusy}
              onClick={() => void handleReject()}
              data-autofocus
            >
              Отклонить ивент
            </Button>
          </>
        }
      >
        <div>
          <label htmlFor="moderation-reject-note" className="mb-1.5 block text-[13px] font-medium text-ink">
            Комментарий для автора{" "}
            <span className="ml-1 text-[12px] font-normal text-faint">необязательно</span>
          </label>
          <Textarea
            id="moderation-reject-note"
            rows={4}
            maxLength={300}
            value={note}
            disabled={rejectingBusy}
            placeholder="Например: добавьте правила участия и уточните дату проведения."
            aria-invalid={noteError ? true : undefined}
            aria-describedby={noteError ? "moderation-reject-note-error" : "moderation-reject-note-hint"}
            onChange={(event) => {
              setNote(event.target.value);
              setNoteError(null);
            }}
          />
          {noteError ? (
            <p id="moderation-reject-note-error" className="mt-1.5 text-[12.5px] text-danger" role="alert">
              {noteError}
            </p>
          ) : (
            <p id="moderation-reject-note-hint" className="mt-1.5 flex justify-between gap-2 text-[12.5px] text-faint">
              <span>Автор увидит комментарий в уведомлении и в карточке ивента.</span>
              <span className="tabular-nums">{note.trim().length} / 300</span>
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
