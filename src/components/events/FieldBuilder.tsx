"use client";

import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2, X } from "lucide-react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Form";
import { FIELD_TYPES, FIELD_TYPE_LABELS, CHOICE_FIELD_TYPES } from "@/shared/constants";
import type { AutofillSource, FieldType, RegistrationField } from "@/demo/types";

export const MAX_REGISTRATION_FIELDS = 20;
const MAX_OPTIONS = 20;

function isChoiceType(type: FieldType): boolean {
  return CHOICE_FIELD_TYPES.includes(type);
}

function newFieldId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `f-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  }
  return `f-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyField(): RegistrationField {
  return {
    id: newFieldId(),
    label: "",
    type: "SHORT_TEXT",
    required: false,
  };
}

export function FieldBuilder({
  fields,
  onChange,
  errors,
  disabled = false,
}: {
  fields: RegistrationField[];
  onChange: (next: RegistrationField[]) => void;
  errors: Record<string, string>;
  disabled?: boolean;
}) {
  const updateAt = (index: number, patch: Partial<RegistrationField>) => {
    onChange(fields.map((field, i) => (i === index ? { ...field, ...patch } : field)));
  };

  const handleTypeChange = (index: number, nextType: FieldType) => {
    const current = fields[index];
    const next: RegistrationField = { ...current, type: nextType };
    if (isChoiceType(nextType)) {
      next.options =
        current.options && current.options.length >= 2 ? [...current.options] : ["Вариант 1", "Вариант 2"];
      next.autofill = undefined;
    } else {
      next.options = undefined;
      next.autofill = nextType === "DISCORD_AUTOFILL" ? current.autofill ?? "username" : undefined;
    }
    onChange(fields.map((field, i) => (i === index ? next : field)));
  };

  const updateOption = (fieldIndex: number, optionIndex: number, value: string) => {
    const options = [...(fields[fieldIndex].options ?? [])];
    options[optionIndex] = value;
    updateAt(fieldIndex, { options });
  };

  const removeOption = (fieldIndex: number, optionIndex: number) => {
    const options = [...(fields[fieldIndex].options ?? [])];
    if (options.length <= 1) return;
    options.splice(optionIndex, 1);
    updateAt(fieldIndex, { options });
  };

  const addOption = (fieldIndex: number) => {
    const options = [...(fields[fieldIndex].options ?? [])];
    if (options.length >= MAX_OPTIONS) return;
    updateAt(fieldIndex, { options: [...options, ""] });
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const removeField = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
  };

  const addField = () => {
    if (fields.length >= MAX_REGISTRATION_FIELDS) return;
    onChange([...fields, createEmptyField()]);
  };

  const rootError = errors.registrationFields ?? errors.fields;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-medium leading-5 text-ink">Поля формы регистрации</p>
          <p className="mt-0.5 text-[12.5px] leading-4 text-faint">
            Вопросы, которые участник заполняет при записи. Порядок полей можно менять.
          </p>
        </div>
        <span className="text-[12px] tabular-nums text-faint">
          {fields.length} / {MAX_REGISTRATION_FIELDS}
        </span>
      </div>

      {rootError ? (
        <p className="mt-2 text-[12.5px] leading-4 text-danger" role="alert">
          {rootError}
        </p>
      ) : null}

      {fields.length === 0 ? (
        <div className="mt-3 flex flex-col items-center justify-center rounded-[12px] border border-dashed border-line-strong bg-subtle/40 px-4 py-6 text-center">
          <p className="text-[13.5px] font-medium text-ink">Полей пока нет</p>
          <p className="mt-1 max-w-[420px] text-[12.5px] leading-[18px] text-muted">
            Участники просто подтвердят регистрацию. Добавьте вопросы, если нужны Riot ID, ранг,
            опыт или другие данные.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            disabled={disabled}
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden />}
            onClick={addField}
          >
            Добавить поле
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {fields.map((field, index) => {
            const prefix = `fields.${index}`;
            const labelId = `field-${index}-label`;
            const typeId = `field-${index}-type`;
            const autofillId = `field-${index}-autofill`;
            const optionsId = `field-${index}-options`;
            const labelError = errors[`${prefix}.label`];
            const typeError = errors[`${prefix}.type`] ?? errors[`${prefix}.id`];
            const optionsError = errors[`${prefix}.options`];
            const choice = isChoiceType(field.type);
            const options = field.options ?? [];
            const fieldNumber = index + 1;
            const labelText = field.label.trim() || `поле ${fieldNumber}`;

            return (
              <div
                key={field.id}
                data-field-index={index}
                className="rounded-[12px] border border-line bg-elevated p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.09em] text-faint">
                    <GripVertical className="h-3.5 w-3.5" aria-hidden />
                    Поле {fieldNumber}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={disabled || index === 0}
                      onClick={() => moveField(index, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                      aria-label={`Переместить поле «${labelText}» выше`}
                      title="Выше"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || index === fields.length - 1}
                      onClick={() => moveField(index, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                      aria-label={`Переместить поле «${labelText}» ниже`}
                      title="Ниже"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeField(index)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-35"
                      aria-label={`Удалить поле «${labelText}»`}
                      title="Удалить поле"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_210px]">
                  <Field label="Название поля" htmlFor={labelId} error={labelError}>
                    <Input
                      id={labelId}
                      value={field.label}
                      disabled={disabled}
                      maxLength={60}
                      placeholder="Например, Riot ID или название команды"
                      aria-invalid={labelError ? true : undefined}
                      aria-describedby={labelError ? `${labelId}-error` : undefined}
                      onChange={(event) => updateAt(index, { label: event.target.value })}
                    />
                  </Field>
                  <Field label="Тип поля" htmlFor={typeId} error={typeError}>
                    <Select
                      id={typeId}
                      value={field.type}
                      disabled={disabled}
                      aria-invalid={typeError ? true : undefined}
                      onChange={(event) => handleTypeChange(index, event.target.value as FieldType)}
                      className="h-[38px] min-h-0 py-0 text-[13.5px]"
                    >
                      {FIELD_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {FIELD_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                {choice ? (
                  <div className="mt-3">
                    <p id={optionsId} className="text-[13px] font-medium leading-5 text-ink">
                      Варианты ответа
                    </p>
                    <div className="mt-1.5 space-y-2">
                      {options.map((option, optionIndex) => {
                        const optionInputId = `${optionsId}-${optionIndex}`;
                        return (
                          <div key={optionIndex} className="flex items-center gap-2">
                            <label htmlFor={optionInputId} className="sr-only">
                              Вариант {optionIndex + 1}
                            </label>
                            <Input
                              id={optionInputId}
                              value={option}
                              disabled={disabled}
                              maxLength={60}
                              placeholder={`Вариант ${optionIndex + 1}`}
                              aria-invalid={optionsError ? true : undefined}
                              aria-describedby={optionsError ? `${optionsId}-error` : undefined}
                              onChange={(event) =>
                                updateOption(index, optionIndex, event.target.value)
                              }
                              className="h-9 min-h-0 py-0 text-[13.5px]"
                            />
                            <button
                              type="button"
                              disabled={disabled || options.length <= 1}
                              onClick={() => removeOption(index, optionIndex)}
                              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-ctl text-faint transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-35"
                              aria-label={`Удалить вариант ${optionIndex + 1}`}
                            >
                              <X className="h-4 w-4" aria-hidden />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {optionsError ? (
                      <p
                        id={`${optionsId}-error`}
                        className="mt-1.5 text-[12.5px] leading-4 text-danger"
                        role="alert"
                      >
                        {optionsError}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[12px] leading-4 text-faint">
                        Минимум два уникальных варианта, до {MAX_OPTIONS}. Пустые строки не
                        сохраняются.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={disabled || options.length >= MAX_OPTIONS}
                      onClick={() => addOption(index)}
                      className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Добавить вариант
                    </button>
                  </div>
                ) : null}

                {field.type === "DISCORD_AUTOFILL" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-start">
                    <Field
                      label="Что подставлять"
                      htmlFor={autofillId}
                      hint="Берётся из демо-профиля Discord и не редактируется участником."
                    >
                      <Select
                        id={autofillId}
                        value={field.autofill ?? "username"}
                        disabled={disabled}
                        onChange={(event) =>
                          updateAt(index, { autofill: event.target.value as AutofillSource })
                        }
                        className="h-[38px] min-h-0 py-0 text-[13.5px]"
                      >
                        <option value="username">Ник в Discord (@username)</option>
                        <option value="displayName">Отображаемое имя</option>
                      </Select>
                    </Field>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <label
                      className={clsx(
                        "inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink",
                        disabled && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={field.required}
                        disabled={disabled}
                        onChange={(event) => updateAt(index, { required: event.target.checked })}
                      />
                      Обязательное поле
                    </label>
                    {field.type === "YES_NO" ? (
                      <span className="text-[12px] text-faint">Участник выбирает «Да» или «Нет»</span>
                    ) : field.type === "NUMBER" ? (
                      <span className="text-[12px] text-faint">Принимает целые и дробные числа</span>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}

          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || fields.length >= MAX_REGISTRATION_FIELDS}
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden />}
            onClick={addField}
          >
            Добавить поле
          </Button>
        </div>
      )}
    </div>
  );
}
