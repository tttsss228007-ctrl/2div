"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Save,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/Form";
import { ModerationBadge, StatusBadge } from "@/components/ui/StatusBadges";
import { CoverPicker } from "@/components/events/CoverPicker";
import { FieldBuilder } from "@/components/events/FieldBuilder";
import {
  canCreateEvent,
  canEditEvent,
  canViewEvent,
  getPublishPolicy,
  hasAnyCreatePermission,
  isAdminOrOwner,
  type PublishPolicy,
} from "@/demo/permissions";
import { validateEventInput } from "@/demo/validation";
import {
  formatTimestamp,
  pluralize,
} from "@/shared/format";
import {
  getActiveUser,
  getEventRegistrations,
} from "@/shared/selectors";
import type {
  DemoEvent,
  EventInput,
  RegistrationField,
} from "@/demo/types";

const FORM_ID = "event-editor-form";

interface SaveAction {
  publish: boolean;
  label: string;
}

function getPolicyHint(
  policy: PublishPolicy,
  categoryName: string | null,
  admin: boolean,
): string {
  if (!categoryName) return "Выберите категорию — от неё зависят правила публикации.";
  const label = `«${categoryName}»`;
  if (policy === "DIRECT") {
    return admin
      ? `Категория ${label}: вы публикуете ивент сразу, без модерации.`
      : `Категория ${label}: ивенты участников публикуются сразу, без модерации.`;
  }
  if (policy === "MODERATION") {
    return `Категория ${label}: ивент попадёт на модерацию и появится в афише после одобрения администратором.`;
  }
  return `Категория ${label}: вы можете создать черновик, но публикация доступна только администраторам.`;
}

export function EventForm({
  mode,
  event,
}: {
  mode: "create" | "edit";
  event?: DemoEvent;
}) {
  const { state, run } = useDemo();
  const { toast } = useToast();
  const router = useRouter();

  const user = state ? getActiveUser(state) : null;

  const availableCategories = useMemo(() => {
    if (!state || !user) return [];
    return state.categories.filter(
      (category) => canCreateEvent(user, category) || (event ? category.id === event.categoryId : false),
    );
  }, [state, user, event]);

  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [categoryId, setCategoryId] = useState(
    () => event?.categoryId ?? availableCategories[0]?.id ?? "",
  );
  const [image, setImage] = useState<string | null>(event?.image ?? null);
  const [date, setDate] = useState<string | null>(event?.date ?? null);
  const [time, setTime] = useState<string | null>(event?.time ?? null);
  const [registrationEnabled, setRegistrationEnabled] = useState(
    event ? event.registrationEnabled : true,
  );
  const [limitInput, setLimitInput] = useState(
    event && event.registrationLimit !== null ? String(event.registrationLimit) : "",
  );
  const [fields, setFields] = useState<RegistrationField[]>(() =>
    event ? (JSON.parse(JSON.stringify(event.registrationFields)) as RegistrationField[]) : [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"primary" | "secondary" | null>(null);

  // Если роль или доступные категории изменились, не оставляем недоступную категорию выбранной.
  useEffect(() => {
    if (availableCategories.length === 0) return;
    if (!availableCategories.some((category) => category.id === categoryId)) {
      setCategoryId(
        mode === "edit" && event ? event.categoryId : availableCategories[0]?.id ?? "",
      );
    }
  }, [availableCategories, categoryId, mode, event]);

  if (!state || !user) return null;

  const backHref = event ? `/events?event=${event.id}` : "/events";

  if (mode === "create" && !hasAnyCreatePermission(user, state.categories)) {
    return (
      <AccessDenied
        title="Создание ивентов недоступно"
        description="В вашей роли и текущих настройках категорий нельзя создавать ивенты. Обратитесь к администратору сообщества или смените демо-профиль."
        actionHref="/events"
        actionLabel="К ивентам"
      />
    );
  }

  if (mode === "edit") {
    if (!event) {
      return (
        <AccessDenied
          title="Ивент не найден"
          description="Возможно, он был удалён или ссылка устарела. Вернитесь к афише и выберите другой ивент."
          actionHref="/events"
          actionLabel="К ивентам"
        />
      );
    }
    if (!canViewEvent(user, event)) {
      return (
        <AccessDenied
          title="Ивент недоступен"
          description="Черновик виден только автору и администраторам сообщества. Смените демо-профиль, чтобы проверить доступ."
          actionHref="/events"
          actionLabel="К ивентам"
        />
      );
    }
    if (!canEditEvent(user, event)) {
      const blockedByStatus = event.status === "CANCELLED" || event.status === "ARCHIVED";
      return (
        <AccessDenied
          title="Редактирование недоступно"
          description={
            blockedByStatus
              ? `Ивент в статусе «${event.status === "CANCELLED" ? "Отменён" : "В архиве"}» нельзя редактировать — карточка доступна только для чтения.`
              : "Редактировать ивент может только автор или администратор сообщества. Смените демо-профиль, чтобы проверить доступ."
          }
          actionHref={`/events?event=${event.id}`}
          actionLabel="К ивенту"
        />
      );
    }
  }

  if (availableCategories.length === 0) {
    return (
      <AccessDenied
        title="Нет доступных категорий"
        description="Ни в одной категории сейчас нельзя создавать ивенты. Измените настройки категорий или выберите другую роль."
        actionHref="/events"
        actionLabel="К ивентам"
      />
    );
  }

  const selectedCategory = state.categories.find((category) => category.id === categoryId) ?? null;
  const policy = getPublishPolicy(user, selectedCategory);
  const admin = isAdminOrOwner(user);
  const isPending = Boolean(event && event.status === "DRAFT" && event.moderationState === "PENDING");
  const isRejected = Boolean(event && event.status === "DRAFT" && event.moderationState === "REJECTED");
  const existingRegistrations = event ? getEventRegistrations(state, event.id).length : 0;

  let primaryAction: SaveAction;
  let secondaryAction: SaveAction | null = null;

  if (!event) {
    if (policy === "DIRECT") {
      primaryAction = { publish: true, label: "Опубликовать ивент" };
      secondaryAction = { publish: false, label: "Сохранить черновик" };
    } else if (policy === "MODERATION") {
      primaryAction = { publish: true, label: "Отправить на модерацию" };
      secondaryAction = { publish: false, label: "Сохранить черновик" };
    } else {
      primaryAction = { publish: false, label: "Сохранить черновик" };
    }
  } else if (event.status !== "DRAFT") {
    primaryAction = { publish: false, label: "Сохранить изменения" };
  } else if (event.moderationState === "PENDING") {
    primaryAction = { publish: true, label: "Сохранить и оставить на модерации" };
    secondaryAction = { publish: false, label: "Вернуть в черновик" };
  } else if (policy === "DIRECT") {
    primaryAction = { publish: true, label: "Опубликовать ивент" };
    secondaryAction = { publish: false, label: isRejected ? "Сохранить без отправки" : "Сохранить черновик" };
  } else if (policy === "MODERATION") {
    primaryAction = { publish: true, label: isRejected ? "Отправить на модерацию снова" : "Отправить на модерацию" };
    secondaryAction = { publish: false, label: isRejected ? "Сохранить без отправки" : "Сохранить черновик" };
  } else {
    primaryAction = { publish: false, label: isRejected ? "Сохранить изменения" : "Сохранить черновик" };
  }

  let policyTone: "accent" | "warn" | "neutral" = "neutral";
  let policyHint = getPolicyHint(policy, selectedCategory?.name ?? null, admin);
  if (event && event.status === "COMPLETED") {
    policyTone = "neutral";
    policyHint =
      "Ивент завершён: изменения сохранятся, но статус и регистрация останутся закрытыми.";
  } else if (event && event.status === "PUBLISHED") {
    policyTone = "neutral";
    policyHint = "Ивент опубликован: изменения сразу появятся в афише без повторной модерации.";
  } else if (isPending) {
    policyTone = "warn";
    policyHint =
      "Ивент на модерации. «Сохранить и оставить на модерации» обновит его без снятия с проверки, «Вернуть в черновик» отзовёт заявку.";
  } else if (policy === "DIRECT") {
    policyTone = "accent";
  } else if (policy === "MODERATION" || policy === "FORBIDDEN") {
    policyTone = "warn";
  }

  const clearError = (key: string) => {
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const clearErrorsWithPrefix = (prefix: string) => {
    setErrors((previous) => {
      const next: Record<string, string> = {};
      let changed = false;
      for (const [key, value] of Object.entries(previous)) {
        if (key.startsWith(prefix)) changed = true;
        else next[key] = value;
      }
      return changed ? next : previous;
    });
  };

  const handleFieldsChange = (next: RegistrationField[]) => {
    setFields(next);
    clearErrorsWithPrefix("fields.");
    clearError("registrationFields");
    setServerError(null);
  };

  const buildRawInput = (): EventInput => {
    const rawLimit = limitInput.trim().replace(",", ".");
    const parsedLimit =
      registrationEnabled && rawLimit !== "" ? Number(rawLimit) : null;
    return {
      title,
      description,
      categoryId,
      image,
      date: date ?? null,
      time: date ? (time ?? null) : null,
      registrationEnabled,
      registrationLimit: parsedLimit,
      registrationFields: registrationEnabled ? fields : [],
    };
  };

  const handleSave = async (publish: boolean, which: "primary" | "secondary") => {
    if (saving !== null) return;
    setServerError(null);

    const rawInput = buildRawInput();
    const validated = validateEventInput(rawInput, state.categories);
    if (!validated.ok) {
      setErrors(validated.errors);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>(`#${FORM_ID} [aria-invalid="true"]`)
          ?.focus({ preventScroll: false });
      });
      return;
    }

    setErrors({});
    setSaving(which);
    const previousIds = new Set(state.events.map((item) => item.id));

    if (!event) {
      const result = await run(
        { type: "CREATE_EVENT", input: validated.value, publish },
        { silent: true },
      );
      if (!result.ok) {
        setSaving(null);
        setServerError(result.error.message);
        toast({ tone: "danger", title: "Не удалось сохранить ивент", description: result.error.message });
        return;
      }
      const created = result.state.events.find((item) => !previousIds.has(item.id)) ?? null;
      setSaving(null);
      if (!publish) {
        toast({
          tone: "success",
          title: "Черновик сохранён",
          description: "Ивент виден только вам и администраторам. Опубликуйте его, когда будете готовы.",
        });
      } else if (created?.status === "PUBLISHED") {
        toast({
          tone: "success",
          title: "Ивент опубликован",
          description: `«${created.title}» уже в афише сообщества.`,
        });
      } else {
        toast({
          tone: "success",
          title: "Ивент отправлен на модерацию",
          description: "Администраторы проверят его и опубликуют — вы получите уведомление.",
        });
      }
      router.push(created ? `/events?event=${created.id}` : "/events");
      return;
    }

    const result = await run(
      { type: "UPDATE_EVENT", eventId: event.id, input: validated.value, publish },
      { silent: true },
    );
    if (!result.ok) {
      setSaving(null);
      setServerError(result.error.message);
      toast({ tone: "danger", title: "Не удалось сохранить ивент", description: result.error.message });
      return;
    }
    const updated = result.state.events.find((item) => item.id === event.id) ?? event;
    setSaving(null);

    if (event.status === "DRAFT") {
      if (event.moderationState === "PENDING") {
        if (updated.moderationState === "NONE") {
          toast({
            tone: "success",
            title: "Ивент возвращён в черновик",
            description: "Заявка с модерации отозвана. Ивент снова виден только вам и администраторам.",
          });
        } else {
          toast({
            tone: "success",
            title: "Изменения сохранены",
            description: "Ивент остался на модерации.",
          });
        }
      } else if (updated.status === "PUBLISHED") {
        toast({
          tone: "success",
          title: "Ивент опубликован",
          description: `«${updated.title}» уже в афише сообщества.`,
        });
      } else if (publish && updated.moderationState === "PENDING") {
        toast({
          tone: "success",
          title: event.moderationState === "REJECTED" ? "Ивент отправлен на модерацию снова" : "Ивент отправлен на модерацию",
          description: "Администраторы проверят его и опубликуют — вы получите уведомление.",
        });
      } else if (updated.moderationState === "REJECTED") {
        toast({
          tone: "success",
          title: "Изменения сохранены",
          description:
            "Ивент остался в статусе «Отклонён» — отправьте его на модерацию, когда исправите замечания.",
        });
      } else {
        toast({ tone: "success", title: "Черновик сохранён" });
      }
    } else if (event.status === "COMPLETED") {
      toast({
        tone: "success",
        title: "Изменения сохранены",
        description: "Ивент завершён — правки сохранены в карточке.",
      });
    } else {
      toast({
        tone: "success",
        title: "Изменения сохранены",
        description: "Правки опубликованы и уже видны в афише.",
      });
    }
    router.push(`/events?event=${event.id}`);
  };

  const errorCount = Object.keys(errors).length;
  const showFieldsError = errors.registrationLimit ?? errors.registrationFields ?? null;
  const hintId = "event-limit-hint";

  return (
    <div className="mx-auto max-w-[880px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-ink"
          >
            ← {event ? "К ивенту" : "К ивентам"}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
              {event ? "Редактировать ивент" : "Новый ивент"}
            </h1>
            {event ? <StatusBadge status={event.status} /> : null}
            {event && event.status === "DRAFT" ? (
              <ModerationBadge state={event.moderationState} />
            ) : null}
          </div>
          <p className="mt-1 max-w-[620px] text-[13.5px] leading-5 text-muted">
            {event
              ? "Обновите описание, обложку, дату или форму регистрации. Изменения сохранятся в демо-состоянии."
              : "Заполните основное, выберите категорию и настройте регистрацию. Поля формы можно менять местами и дополнять."}
          </p>
        </div>
      </div>

      <form
        id={FORM_ID}
        noValidate
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          void handleSave(primaryAction.publish, "primary");
        }}
        className="space-y-4"
      >
        {serverError ? (
          <div
            id="event-form-server-error"
            role="alert"
            className="flex items-start gap-2.5 rounded-[12px] border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] leading-5 text-ink"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
            <div>
              <p className="font-semibold">Не удалось сохранить ивент</p>
              <p className="mt-0.5 text-muted">{serverError}</p>
            </div>
          </div>
        ) : null}

        {errorCount > 0 ? (
          <div
            id="event-form-error-summary"
            role="alert"
            className="flex items-start gap-2.5 rounded-[12px] border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] leading-5 text-ink"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
            <div>
              <p className="font-semibold">
                Проверьте форму: {errorCount} {pluralize(errorCount, "поле требует", "поля требуют", "полей требуют")} внимания.
              </p>
              <p className="mt-0.5 text-muted">
                Ошибки отмечены под соответствующими полями — исправьте их и попробуйте снова.
              </p>
            </div>
          </div>
        ) : null}

        {event && isPending ? (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-warn/30 bg-warn-soft px-4 py-3">
            <Clock className="mt-0.5 h-4 w-4 flex-shrink-0 text-warn" aria-hidden />
            <div className="text-[13px] leading-5">
              <p className="font-semibold text-ink">Ивент на модерации</p>
              <p className="mt-0.5 text-muted">
                Сохранение оставит его на проверке. Кнопка «Вернуть в черновик» отзовёт заявку с
                модерации.
              </p>
            </div>
          </div>
        ) : null}

        {event && isRejected ? (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-danger/30 bg-danger-soft px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
            <div className="text-[13px] leading-5">
              <p className="font-semibold text-ink">Ивент отклонён модератором</p>
              <p className="mt-0.5 text-muted">
                {event.moderationNote
                  ? `Комментарий: ${event.moderationNote}`
                  : "Исправьте описание и отправьте ивент на модерацию снова."}
              </p>
              <p className="mt-1 text-[12.5px] text-faint">
                Отклонён {formatTimestamp(event.updatedAt, false)}. Сохранение без отправки оставит
                статус «Отклонён».
              </p>
            </div>
          </div>
        ) : null}

        <section className="card p-4 sm:p-5" aria-labelledby="event-section-main">
          <h2 id="event-section-main" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Основное
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
            Название, описание, категория и обложка — то, что участники увидят в афише первым.
          </p>

          <div className="mt-4 space-y-4">
            <Field label="Название" htmlFor="event-title" required error={errors.title}>
              <Input
                id="event-title"
                value={title}
                disabled={saving !== null}
                placeholder="Например, Весенний турнир по Valorant"
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={errors.title ? "event-title-error" : undefined}
                onChange={(changeEvent) => {
                  setTitle(changeEvent.target.value);
                  clearError("title");
                  setServerError(null);
                }}
              />
            </Field>

            <Field
              label="Описание"
              htmlFor="event-description"
              required
              error={errors.description}
              hint="Формат, правила, призы и что взять с собой. Пустые строки сохраняются как абзацы."
            >
              <Textarea
                id="event-description"
                rows={8}
                value={description}
                disabled={saving !== null}
                placeholder="Расскажите, что будет на ивенте и как к нему подготовиться…"
                aria-invalid={errors.description ? true : undefined}
                aria-describedby={
                  errors.description ? "event-description-error" : "event-description-hint"
                }
                onChange={(changeEvent) => {
                  setDescription(changeEvent.target.value);
                  clearError("description");
                  setServerError(null);
                }}
              />
            </Field>
            <div className="flex items-center justify-between gap-2 text-[12px] leading-4">
              <span className="text-faint">Поддерживаются абзацы и переносы строк.</span>
              <span
                className={clsx(
                  "tabular-nums",
                  description.length > 5000 ? "font-medium text-danger" : "text-faint",
                )}
              >
                {description.length} / 5000
              </span>
            </div>

            <Field label="Категория" htmlFor="event-category" required error={errors.categoryId}>
              <Select
                id="event-category"
                value={categoryId}
                disabled={saving !== null}
                aria-invalid={errors.categoryId ? true : undefined}
                aria-describedby={errors.categoryId ? "event-category-error" : undefined}
                onChange={(changeEvent) => {
                  setCategoryId(changeEvent.target.value);
                  clearError("categoryId");
                  setServerError(null);
                }}
              >
                {categoryId === "" ? <option value="">Выберите категорию…</option> : null}
                {availableCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>

            <div
              className={clsx(
                "flex items-start gap-2.5 rounded-[11px] border px-3.5 py-2.5 text-[12.5px] leading-[18px]",
                policyTone === "accent" && "border-accent/30 bg-accent-soft",
                policyTone === "warn" && "border-warn/30 bg-warn-soft",
                policyTone === "neutral" && "border-line bg-subtle",
              )}
            >
              {policyTone === "accent" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
              ) : policyTone === "warn" ? (
                policy === "FORBIDDEN" ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0 text-warn" aria-hidden />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-warn" aria-hidden />
                )
              ) : (
                <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
              )}
              <span className="text-muted">
                <span className="font-medium text-ink">Правила публикации. </span>
                {policyHint}
              </span>
            </div>

            <CoverPicker
              value={image}
              onChange={(nextImage) => {
                setImage(nextImage);
                clearError("image");
                setServerError(null);
              }}
              disabled={saving !== null}
              error={errors.image}
            />
          </div>
        </section>

        <section className="card p-4 sm:p-5" aria-labelledby="event-section-when">
          <h2 id="event-section-when" className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Дата и время
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
            Необязательно: ивент без даты может висеть в афише как свободный вход или «скоро».
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Дата" htmlFor="event-date" optionalLabel error={errors.date}>
              <Input
                id="event-date"
                type="date"
                value={date ?? ""}
                disabled={saving !== null}
                aria-invalid={errors.date ? true : undefined}
                aria-describedby={errors.date ? "event-date-error" : undefined}
                onChange={(changeEvent) => {
                  const nextDate = changeEvent.target.value || null;
                  setDate(nextDate);
                  if (!nextDate) setTime(null);
                  clearError("date");
                  clearError("time");
                  setServerError(null);
                }}
              />
            </Field>
            <Field
              label="Время"
              htmlFor="event-time"
              optionalLabel
              error={errors.time}
              hint={date ? "Местное время сообщества." : "Сначала укажите дату."}
            >
              <Input
                id="event-time"
                type="time"
                value={time ?? ""}
                disabled={saving !== null || !date}
                aria-invalid={errors.time ? true : undefined}
                aria-describedby={errors.time ? "event-time-error" : undefined}
                onChange={(changeEvent) => {
                  setTime(changeEvent.target.value || null);
                  clearError("time");
                  setServerError(null);
                }}
              />
            </Field>
          </div>
          {date ? (
            <p className="mt-3 text-[12px] text-faint">
              Предпросмотр: {date.split("-").reverse().join(".")}
              {time ? `, ${time}` : " · время не указано"}
            </p>
          ) : null}
        </section>

        <section className="card p-4 sm:p-5" aria-labelledby="event-section-registration">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="event-section-registration"
                className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
              >
                Регистрация
              </h2>
              <p className="mt-0.5 max-w-[560px] text-[12.5px] leading-[18px] text-muted">
                {registrationEnabled
                  ? "Участники заполнят форму, а вы увидите их заявки в отдельной таблице и сможете выгрузить CSV."
                  : "Регистрация выключена: ивент будет работать как свободный вход без заявок и лимита."}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[13px] font-medium text-ink" id="registration-switch-label">
                {registrationEnabled ? "Включена" : "Выключена"}
              </span>
              <Switch
                checked={registrationEnabled}
                disabled={saving !== null}
                aria-labelledby="registration-switch-label"
                onCheckedChange={(checked) => {
                  setRegistrationEnabled(checked);
                  clearError("registrationLimit");
                  clearError("registrationFields");
                  setServerError(null);
                }}
              />
            </div>
          </div>

          {registrationEnabled ? (
            <div className="mt-4 space-y-5 border-t border-line pt-4">
              <Field
                label="Лимит участников"
                htmlFor="event-limit"
                optionalLabel
                error={errors.registrationLimit}
                hint={
                  existingRegistrations > 0
                    ? `Уже зарегистрировано: ${existingRegistrations}. Если указать лимит меньше, новые заявки закроются, а существующие сохранятся. Оставьте пустым для неограниченной записи.`
                    : "Оставьте пустым, если количество участников не ограничено. Когда лимит заполнится, регистрация закроется автоматически."
                }
              >
                <Input
                  id="event-limit"
                  type="number"
                  min={1}
                  max={10000}
                  step={1}
                  inputMode="numeric"
                  value={limitInput}
                  disabled={saving !== null}
                  placeholder="Без ограничений"
                  aria-invalid={errors.registrationLimit ? true : undefined}
                  aria-describedby={
                    errors.registrationLimit ? "event-limit-error" : hintId
                  }
                  onChange={(changeEvent) => {
                    setLimitInput(changeEvent.target.value);
                    clearError("registrationLimit");
                    setServerError(null);
                  }}
                  className="sm:max-w-[240px]"
                />
              </Field>
              {showFieldsError ? (
                <p className="text-[12.5px] leading-4 text-danger" role="alert">
                  {showFieldsError}
                </p>
              ) : null}

              <FieldBuilder
                fields={fields}
                onChange={handleFieldsChange}
                errors={errors}
                disabled={saving !== null}
              />
            </div>
          ) : (
            <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-line bg-subtle px-3.5 py-3 text-[12.5px] leading-[18px] text-muted">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
              <span>
                Лимит и поля формы не сохраняются, пока регистрация выключена. Включите переключатель,
                чтобы настроить заявки.
              </span>
            </div>
          )}
        </section>

        <div className="sticky bottom-3 z-20 flex flex-col-reverse gap-3 rounded-card border border-line bg-panel/95 px-4 py-3 shadow-[var(--shadow-panel)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-4 text-faint">
            {event
              ? `Редактирует ${user.displayName} · изменения попадут в журнал действий.`
              : "Ивент сохранится в изолированном демо-состоянии и попадёт в журнал действий."}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link href={backHref} className={buttonClasses("ghost", "md")}>
              Отмена
            </Link>
            {secondaryAction ? (
              <Button
                variant="secondary"
                loading={saving === "secondary"}
                disabled={saving !== null}
                leftIcon={<Save className="h-4 w-4" aria-hidden />}
                onClick={() => void handleSave(secondaryAction.publish, "secondary")}
              >
                {secondaryAction.label}
              </Button>
            ) : null}
            <Button
              type="submit"
              variant="primary"
              loading={saving === "primary"}
              disabled={saving !== null}
              leftIcon={<Save className="h-4 w-4" aria-hidden />}
            >
              {primaryAction.label}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
