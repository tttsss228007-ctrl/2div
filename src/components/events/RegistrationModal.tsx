"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, Users, XCircle } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { RegistrationFieldsForm } from "@/components/events/RegistrationFields";
import {
  emptyRegistrationAnswers,
  validateRegistrationAnswers,
} from "@/demo/validation";
import {
  getActiveUser,
  getCategoryName,
  getEventRegistrations,
} from "@/shared/selectors";
import { formatEventDate } from "@/shared/format";
import type { DemoEvent, RegistrationAnswers } from "@/demo/types";

const FORM_ID = "registration-form";

export function RegistrationModal({
  event,
  onClose,
}: {
  event: DemoEvent;
  onClose: () => void;
}) {
  const { state, run } = useDemo();
  const { toast } = useToast();
  const user = state ? getActiveUser(state) : null;
  const [answers, setAnswers] = useState<RegistrationAnswers>(() =>
    user ? emptyRegistrationAnswers(event.registrationFields, user) : {},
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!state || !user) return null;

  const registrations = getEventRegistrations(state, event.id);
  const alreadyRegistered = registrations.some((registration) => registration.userId === user.id);
  const limit = event.registrationLimit;
  const isFull = limit !== null && registrations.length >= limit;
  const remaining = limit !== null ? Math.max(0, limit - registrations.length) : null;
  const disabled = alreadyRegistered || isFull;

  const handleSubmit = async () => {
    if (disabled || submitting) return;
    const validated = validateRegistrationAnswers(event.registrationFields, user, answers);
    if (!validated.ok) {
      setErrors(validated.errors);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>(`#${FORM_ID} [aria-invalid="true"], #${FORM_ID} [data-invalid="true"]`)
          ?.focus({ preventScroll: false });
      });
      return;
    }
    setErrors({});
    setServerError(null);
    setSubmitting(true);
    const result = await run(
      { type: "REGISTER_FOR_EVENT", eventId: event.id, answers: validated.value },
      { silent: true },
    );
    setSubmitting(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Вы зарегистрированы",
        description: `Заявка на «${event.title}» сохранена.`,
      });
      onClose();
    } else {
      setServerError(result.error.message);
      toast({
        tone: "danger",
        title: "Не удалось зарегистрироваться",
        description: result.error.message,
      });
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Регистрация на ивент"
      description={event.title}
      size="lg"
      hideClose={submitting}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Отмена
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            loading={submitting}
            disabled={disabled}
          >
            {alreadyRegistered
              ? "Вы уже зарегистрированы"
              : isFull
                ? "Мест не осталось"
                : "Подтвердить регистрацию"}
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[12px] border border-line bg-subtle px-4 py-3 text-[13px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-faint" aria-hidden />
          {formatEventDate(event.date, event.time)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-4 w-4 text-faint" aria-hidden />
          {limit !== null
            ? `Занято ${registrations.length} из ${limit}${remaining !== null ? ` · свободно ${remaining}` : ""}`
            : `Зарегистрировано: ${registrations.length} · без лимита`}
        </span>
        <span className="text-faint">· {getCategoryName(state, event.categoryId)}</span>
      </div>

      {limit !== null ? (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle" aria-hidden>
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${Math.min(100, Math.round((registrations.length / limit) * 100))}%` }}
          />
        </div>
      ) : null}

      {alreadyRegistered ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-[13px] leading-5 text-ink">
          <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
          <span>Вы уже зарегистрированы на этот ивент. Изменить ответы может организатор.</span>
        </div>
      ) : isFull ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-5 text-ink">
          <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
          <span>Свободных мест не осталось. Регистрация закрыта.</span>
        </div>
      ) : serverError ? (
        <div
          className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-5 text-ink"
          role="alert"
        >
          <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form
        id={FORM_ID}
        className="mt-5"
        noValidate
        onSubmit={(event_) => {
          event_.preventDefault();
          void handleSubmit();
        }}
      >
        <fieldset disabled={disabled || submitting} className="min-w-0">
          <RegistrationFieldsForm
            fields={event.registrationFields}
            values={answers}
            errors={errors}
            onChange={setAnswers}
            user={user}
            idPrefix="reg"
          />
        </fieldset>
      </form>
    </Modal>
  );
}
