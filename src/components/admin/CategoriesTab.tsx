"use client";

import { useState } from "react";
import { Plus, SquarePen, Tags } from "lucide-react";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Input, Switch, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { validateCategoryInput } from "@/demo/validation";
import type { Category, CategoryInput, DemoState } from "@/demo/types";

interface CategoryDraft {
  name: string;
  description: string;
  memberCanCreate: boolean;
  memberCanPublish: boolean;
  moderationRequired: boolean;
}

function emptyDraft(): CategoryDraft {
  return {
    name: "",
    description: "",
    memberCanCreate: true,
    memberCanPublish: false,
    moderationRequired: true,
  };
}

function draftFromCategory(category: Category): CategoryDraft {
  return {
    name: category.name,
    description: category.description,
    memberCanCreate: category.createRoles.includes("MEMBER"),
    memberCanPublish: category.publishRoles.includes("MEMBER"),
    moderationRequired: category.moderationRequired,
  };
}

function memberPolicySummary(category: Category): {
  label: string;
  tone: "accent" | "warn" | "info" | "neutral";
} {
  const canCreate = category.createRoles.includes("MEMBER");
  const canPublish = category.publishRoles.includes("MEMBER");
  if (!canCreate) return { label: "Участники не могут создавать", tone: "neutral" };
  if (category.moderationRequired) return { label: "Создание → на модерацию", tone: "warn" };
  if (canPublish) return { label: "Создание и публикация сразу", tone: "accent" };
  return { label: "Создание черновиков, публикуют админы", tone: "info" };
}

export function CategoriesTab({ state }: { state: DemoState }) {
  const { run } = useDemo();
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const open = editingId !== undefined;
  const editingCategory =
    editingId && typeof editingId === "string"
      ? state.categories.find((category) => category.id === editingId) ?? null
      : null;

  const openCreate = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    setErrors({});
    setServerError(null);
  };

  const openEdit = (category: Category) => {
    setEditingId(category.id);
    setDraft(draftFromCategory(category));
    setErrors({});
    setServerError(null);
  };

  const close = () => {
    if (saving) return;
    setEditingId(undefined);
    setErrors({});
    setServerError(null);
  };

  const update = (patch: Partial<CategoryDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
    setErrors({});
    setServerError(null);
  };

  const effectivePublishAllowed = draft.memberCanCreate && !draft.moderationRequired;
  const effectiveMemberCanPublish = effectivePublishAllowed && draft.memberCanPublish;

  const handleSave = async () => {
    if (saving) return;
    const input: CategoryInput = {
      id: editingCategory?.id ?? null,
      name: draft.name,
      description: draft.description,
      memberCanCreate: draft.memberCanCreate,
      memberCanPublish: draft.memberCanPublish,
      moderationRequired: draft.moderationRequired,
    };
    const validated = validateCategoryInput(input, state.categories, editingCategory?.id ?? null);
    if (!validated.ok) {
      setErrors(validated.errors);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>('#category-form [aria-invalid="true"]')
          ?.focus();
      });
      return;
    }
    setErrors({});
    setSaving(true);
    const result = await run(
      { type: "UPSERT_CATEGORY", category: validated.value },
      { silent: true },
    );
    setSaving(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: editingCategory ? "Категория обновлена" : "Категория создана",
        description: `«${validated.value.name}»: ${memberPolicySummary({
          id: editingCategory?.id ?? "",
          name: validated.value.name,
          description: validated.value.description,
          createRoles: validated.value.memberCanCreate ? ["OWNER", "ADMIN", "MEMBER"] : ["OWNER", "ADMIN"],
          publishRoles: validated.value.memberCanPublish ? ["OWNER", "ADMIN", "MEMBER"] : ["OWNER", "ADMIN"],
          moderationRequired: validated.value.moderationRequired,
        }).label.toLowerCase()}.`,
      });
      setEditingId(undefined);
    } else {
      setServerError(result.error.message);
    }
  };

  const eventCounts = new Map<string, number>();
  for (const event of state.events) {
    eventCounts.set(event.categoryId, (eventCounts.get(event.categoryId) ?? 0) + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Категории ивентов</h2>
          <p className="mt-0.5 max-w-[680px] text-[13px] leading-5 text-muted">
            Категория определяет, могут ли участники создавать ивенты, нужна ли модерация и кто
            публикует ивент в афишу. Владелец и администраторы всегда могут создавать и публиковать
            ивенты в любой категории.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          className="flex-shrink-0 self-start sm:self-auto"
          leftIcon={<Plus className="h-4 w-4" aria-hidden />}
          onClick={openCreate}
        >
          Новая категория
        </Button>
      </div>

      <ul className="grid gap-3 md:grid-cols-2">
        {state.categories.map((category) => {
          const policy = memberPolicySummary(category);
          const count = eventCounts.get(category.id) ?? 0;
          return (
            <li key={category.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                      {category.name}
                    </h3>
                    <Badge tone="neutral">{count} ивентов</Badge>
                  </div>
                  <p className="mt-1 text-[13px] leading-[19px] text-muted">
                    {category.description || "Без описания"}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-shrink-0"
                  leftIcon={<SquarePen className="h-3.5 w-3.5" aria-hidden />}
                  onClick={() => openEdit(category)}
                >
                  Изменить
                </Button>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <Badge tone={policy.tone}>{policy.label}</Badge>
                {category.moderationRequired ? (
                  <Badge tone="outline">Модерация включена</Badge>
                ) : (
                  <Badge tone="outline">Без модерации</Badge>
                )}
                <span className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] text-faint">
                  <Tags className="h-3.5 w-3.5" aria-hidden />
                  Создают:{" "}
                  {category.createRoles.includes("MEMBER") ? "все роли" : "владелец и админы"}
                  {" · "}
                  Публикуют:{" "}
                  {category.publishRoles.includes("MEMBER") && !category.moderationRequired
                    ? "все роли"
                    : category.moderationRequired
                      ? "админы после модерации"
                      : "владелец и админы"}
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        open={open}
        onClose={close}
        title={editingCategory ? "Изменить категорию" : "Новая категория"}
        description={
          editingCategory
            ? "Изменения правил сразу применятся к новым ивентам и попавшим в журнал действиям."
            : "Задайте название и правила создания и публикации ивентов для участников."
        }
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={saving}>
              Отмена
            </Button>
            <Button type="submit" form="category-form" variant="primary" loading={saving}>
              {editingCategory ? "Сохранить категорию" : "Создать категорию"}
            </Button>
          </>
        }
      >
        <form
          id="category-form"
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          {serverError ? (
            <div
              role="alert"
              className="rounded-[11px] border border-danger/35 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-5 text-ink"
            >
              {serverError}
            </div>
          ) : null}

          <Field label="Название" htmlFor="category-name" required error={errors.name}>
            <Input
              id="category-name"
              value={draft.name}
              maxLength={60}
              disabled={saving}
              placeholder="Например, Турниры"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "category-name-error" : undefined}
              onChange={(event) => update({ name: event.target.value })}
            />
          </Field>

          <Field
            label="Описание"
            htmlFor="category-description"
            optionalLabel
            error={errors.description}
            hint="Коротко объясните, какие ивенты относятся к категории."
          >
            <Textarea
              id="category-description"
              rows={2}
              value={draft.description}
              maxLength={160}
              disabled={saving}
              placeholder="Соревнования, сетки, призы и всё, что связано с рейтингом."
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={
                errors.description ? "category-description-error" : "category-description-hint"
              }
              onChange={(event) => update({ description: event.target.value })}
            />
          </Field>

          <div className="space-y-2.5 rounded-[12px] border border-line bg-subtle/50 p-3.5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p id="cat-create-label" className="text-[13.5px] font-medium leading-5 text-ink">
                  Участники могут создавать ивенты
                </p>
                <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                  Если выключено, создавать ивенты в категории смогут только владелец и
                  администраторы.
                </p>
              </div>
              <Switch
                checked={draft.memberCanCreate}
                disabled={saving}
                aria-labelledby="cat-create-label"
                onCheckedChange={(checked) => update({ memberCanCreate: checked })}
              />
            </div>

            <div className="border-t border-line pt-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p id="cat-moderation-label" className="text-[13.5px] font-medium leading-5 text-ink">
                    Требуется модерация
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                    Ивенты участников попадают на проверку администратору и публикуются после
                    одобрения. Пока идёт проверка, ивент виден только автору и администрации.
                  </p>
                </div>
                <Switch
                  checked={draft.moderationRequired}
                  disabled={saving || !draft.memberCanCreate}
                  aria-labelledby="cat-moderation-label"
                  onCheckedChange={(checked) => update({ moderationRequired: checked })}
                />
              </div>
            </div>

            <div className="border-t border-line pt-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p
                    id="cat-publish-label"
                    className={
                      effectivePublishAllowed
                        ? "text-[13.5px] font-medium leading-5 text-ink"
                        : "text-[13.5px] font-medium leading-5 text-faint"
                    }
                  >
                    Участники публикуют сразу, без модерации
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-[18px] text-muted">
                    {!draft.memberCanCreate
                      ? "Недоступно: участники не могут создавать ивенты в этой категории."
                      : draft.moderationRequired
                        ? "Недоступно, пока включена модерация: ивент публикуется только после одобрения."
                        : effectiveMemberCanPublish
                          ? "Ивент сразу появляется в афише. Выключите, если участники могут создавать только черновики."
                          : "Участники создают черновики, а публикуют их владелец или администратор."}
                  </p>
                </div>
                <Switch
                  checked={effectiveMemberCanPublish}
                  disabled={saving || !effectivePublishAllowed}
                  aria-labelledby="cat-publish-label"
                  onCheckedChange={(checked) => update({ memberCanPublish: checked })}
                />
              </div>
            </div>
          </div>

          <div className="rounded-[11px] border border-line bg-panel px-3.5 py-2.5 text-[12.5px] leading-[18px] text-muted">
            <span className="font-medium text-ink">Итог для участника: </span>
            {!draft.memberCanCreate
              ? "создание ивентов в категории недоступно."
              : draft.moderationRequired
                ? draft.memberCanPublish
                  ? "создаёт ивент → ивент уходит на модерацию → публикуется после одобрения («Отправить на модерацию»)."
                  : "создаёт ивент → ивент уходит на модерацию → публикуется после одобрения."
                : effectiveMemberCanPublish
                  ? "создаёт ивент → публикуется сразу."
                  : "создаёт только черновик → публикует владелец или администратор."}
          </div>
        </form>
      </Modal>
    </div>
  );
}
