"use client";

import { useState } from "react";
import { ClipboardList, Download, Pencil, XCircle } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Drawer } from "@/components/ui/Drawer";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  RegistrationFieldsForm,
  normalizeAnswersForForm,
} from "@/components/events/RegistrationFields";
import {
  getActiveUser,
  getEventRegistrations,
  findUser,
} from "@/shared/selectors";
import {
  formatAnswer,
  formatTimestamp,
  pluralize,
  slugifyFilename,
} from "@/shared/format";
import { validateRegistrationAnswers } from "@/demo/validation";
import { downloadCsv, type CsvCell } from "@/shared/csv";
import type {
  DemoEvent,
  Registration,
  RegistrationAnswers,
} from "@/demo/types";

const EDIT_FORM_ID = "application-edit-form";

export function ApplicationsDrawer({
  event,
  onClose,
}: {
  event: DemoEvent;
  onClose: () => void;
}) {
  const { state, run } = useDemo();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Registration | null>(null);
  const [editAnswers, setEditAnswers] = useState<RegistrationAnswers>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editServerError, setEditServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!state) return null;
  const user = getActiveUser(state);
  const registrations = getEventRegistrations(state, event.id).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const limit = event.registrationLimit;
  const participant = editing ? findUser(state, editing.userId) : null;
  const filledPercent =
    limit !== null && limit > 0 ? Math.min(100, Math.round((registrations.length / limit) * 100)) : 0;

  const handleExport = () => {
    const header: CsvCell[] = [
      "Участник",
      "Discord",
      "Дата регистрации",
      ...event.registrationFields.map((field) => field.label),
    ];
    const rows: CsvCell[][] = registrations.map((registration) => {
      const person = findUser(state, registration.userId);
      const answers = event.registrationFields.map((field) => {
        const value = formatAnswer(field, registration.answers[field.id]);
        return value === "—" ? "" : value;
      });
      return [
        person?.displayName ?? "Неизвестный участник",
        person ? `@${person.username}` : "",
        formatTimestamp(registration.createdAt),
        ...answers,
      ];
    });
    const filename = `zayavki-${slugifyFilename(event.title)}.csv`;
    downloadCsv(filename, [header, ...rows]);
    toast({
      tone: "success",
      title: "CSV-файл сформирован",
      description: `${filename} · ${registrations.length} ${pluralize(registrations.length, "заявка", "заявки", "заявок")}`,
    });
  };

  const startEdit = (registration: Registration) => {
    const target = findUser(state, registration.userId);
    if (!target) {
      toast({ tone: "danger", title: "Участник заявки не найден" });
      return;
    }
    setEditing(registration);
    setEditAnswers(normalizeAnswersForForm(event.registrationFields, registration.answers, target));
    setEditErrors({});
    setEditServerError(null);
  };

  const closeEdit = () => {
    if (saving) return;
    setEditing(null);
  };

  const saveEdit = async () => {
    if (!editing || !participant || saving) return;
    const validated = validateRegistrationAnswers(event.registrationFields, participant, editAnswers);
    if (!validated.ok) {
      setEditErrors(validated.errors);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>(`#${EDIT_FORM_ID} [aria-invalid="true"]`)
          ?.focus({ preventScroll: false });
      });
      return;
    }
    setEditErrors({});
    setEditServerError(null);
    setSaving(true);
    const result = await run(
      { type: "UPDATE_REGISTRATION", registrationId: editing.id, answers: validated.value },
      { silent: true },
    );
    setSaving(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Заявка обновлена",
        description: `${participant.displayName} · «${event.title}»`,
      });
      setEditing(null);
    } else {
      setEditServerError(result.error.message);
      toast({ tone: "danger", title: "Не удалось сохранить заявку", description: result.error.message });
    }
  };

  return (
    <>
      <Drawer
        open
        onClose={() => {
          if (!saving) onClose();
        }}
        title="Заявки на ивент"
        description={event.title}
        width="xl"
        headerExtra={
          registrations.length > 0 ? (
            <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-muted">
              {limit !== null ? `${registrations.length} / ${limit}` : registrations.length}
            </span>
          ) : null
        }
      >
        {registrations.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Заявок пока нет"
            description="Как только участники зарегистрируются, их ответы появятся здесь. Заявки можно редактировать и выгружать в CSV."
            className="m-4"
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="min-w-[180px] flex-1">
                <p className="text-[13px] text-muted">
                  Зарегистрировано{" "}
                  <span className="font-semibold text-ink">{registrations.length}</span>
                  {limit !== null ? (
                    <>
                      {" "}
                      из <span className="font-semibold text-ink">{limit}</span>
                    </>
                  ) : (
                    " · без лимита"
                  )}
                </p>
                {limit !== null ? (
                  <div className="mt-1.5 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-subtle" aria-hidden>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${filledPercent}%` }} />
                  </div>
                ) : null}
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" aria-hidden />}
                onClick={handleExport}
              >
                Экспорт CSV
              </Button>
            </div>

            <div className="p-4 sm:p-5">
              <div className="scrollbar-slim overflow-x-auto rounded-[12px] border border-line">
                <table className="w-full min-w-max border-collapse text-left">
                  <thead>
                    <tr className="bg-subtle">
                      <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-semibold text-muted">
                        Участник
                      </th>
                      <th scope="col" className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-semibold text-muted">
                        Дата заявки
                      </th>
                      {event.registrationFields.map((field) => (
                        <th
                          key={field.id}
                          scope="col"
                          className="whitespace-nowrap px-3.5 py-2.5 text-[12px] font-semibold text-muted"
                        >
                          {field.label}
                        </th>
                      ))}
                      <th scope="col" className="w-px px-3 py-2.5">
                        <span className="sr-only">Действия</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {registrations.map((registration) => {
                      const person = findUser(state, registration.userId);
                      const name = person?.displayName ?? "Неизвестный участник";
                      return (
                        <tr key={registration.id} className="align-top transition-colors hover:bg-hover/60">
                          <td className="px-3.5 py-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={name} color={person?.avatarColor ?? "#8b9cf7"} size="sm" />
                              <div className="min-w-0">
                                <p className="whitespace-nowrap text-[13px] font-medium text-ink">{name}</p>
                                <p className="whitespace-nowrap text-[12px] text-faint">
                                  {person ? `@${person.username}` : "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-3 text-[12.5px] text-muted">
                            {formatTimestamp(registration.createdAt, false)}
                          </td>
                          {event.registrationFields.map((field) => {
                            const text = formatAnswer(field, registration.answers[field.id]);
                            return (
                              <td
                                key={field.id}
                                className="max-w-[260px] whitespace-normal break-words px-3.5 py-3 text-[13px] leading-5 text-ink"
                                title={text.length > 60 ? text : undefined}
                              >
                                {text === "—" ? <span className="text-faint">—</span> : text}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => startEdit(registration)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
                              aria-label={`Изменить заявку: ${name}`}
                              title="Изменить заявку"
                            >
                              <Pencil className="h-4 w-4" aria-hidden />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2.5 text-[12px] leading-4 text-faint">
                Изменения ответов сохраняются в журнале действий, а участник получает уведомление.
              </p>
            </div>
          </>
        )}
      </Drawer>

      {editing && participant ? (
        <Modal
          open
          onClose={closeEdit}
          title={`Заявка · ${participant.displayName}`}
          description={`${event.title} · подана ${formatTimestamp(editing.createdAt)}`}
          size="lg"
          hideClose={saving}
          footer={
            <>
              <Button variant="ghost" onClick={closeEdit} disabled={saving}>
                Отмена
              </Button>
              <Button
                type="submit"
                form={EDIT_FORM_ID}
                variant="primary"
                loading={saving}
              >
                Сохранить изменения
              </Button>
            </>
          }
        >
          <div className="flex items-center gap-3 rounded-[12px] border border-line bg-subtle px-3.5 py-3">
            <Avatar name={participant.displayName} color={participant.avatarColor} size="md" />
            <div className="min-w-0 text-[13px]">
              <p className="font-medium text-ink">
                {participant.displayName}{" "}
                <span className="font-normal text-muted">@{participant.username}</span>
              </p>
              <p className="truncate text-[12px] text-faint">Discord ID: {participant.discordId}</p>
            </div>
          </div>

          {editServerError ? (
            <div
              className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-5 text-ink"
              role="alert"
            >
              <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
              <span>{editServerError}</span>
            </div>
          ) : null}

          <form
            id={EDIT_FORM_ID}
            className="mt-5"
            noValidate
            onSubmit={(event_) => {
              event_.preventDefault();
              void saveEdit();
            }}
          >
            <fieldset disabled={saving} className="min-w-0">
              <RegistrationFieldsForm
                fields={event.registrationFields}
                values={editAnswers}
                errors={editErrors}
                onChange={setEditAnswers}
                user={participant}
                idPrefix={`app-${editing.id}`}
              />
            </fieldset>
          </form>
          <p className="mt-3 text-[12px] leading-4 text-faint">
            Редактирует {user.displayName}. Заполненный Discord-профиль менять не нужно — он берётся из профиля участника.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
