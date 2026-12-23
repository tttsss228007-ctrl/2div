"use client";

import { AlertCircle } from "lucide-react";
import { clsx } from "clsx";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { autofillValue } from "@/demo/validation";
import type {
  AnswerValue,
  DemoUser,
  RegistrationAnswers,
  RegistrationField,
} from "@/demo/types";

export function normalizeAnswersForForm(
  fields: RegistrationField[],
  raw: RegistrationAnswers | null | undefined,
  user: DemoUser,
): RegistrationAnswers {
  const result: RegistrationAnswers = {};
  for (const field of fields) {
    const value = raw ? raw[field.id] : undefined;
    if (field.type === "DISCORD_AUTOFILL") {
      result[field.id] = autofillValue(field, user);
      continue;
    }
    if (field.type === "CHECKBOXES") {
      const options = field.options ?? [];
      result[field.id] = Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string" && options.includes(item))
        : [];
      continue;
    }
    if (field.type === "YES_NO") {
      result[field.id] = value === true ? true : value === false ? false : null;
      continue;
    }
    if (field.type === "NUMBER") {
      result[field.id] = value === null || value === undefined || value === "" ? "" : String(value);
      continue;
    }
    if (field.type === "SELECT" || field.type === "RADIO") {
      const options = field.options ?? [];
      result[field.id] =
        typeof value === "string" && options.includes(value) ? value : "";
      continue;
    }
    result[field.id] = typeof value === "string" ? value : "";
  }
  return result;
}

function GroupError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[12.5px] leading-4 text-danger" role="alert">
      <AlertCircle className="mt-px h-3.5 w-3.5 flex-shrink-0" aria-hidden />
      {error}
    </p>
  );
}

function GroupLegend({
  label,
  required,
  htmlFor,
}: {
  label: string;
  required: boolean;
  htmlFor?: string;
}) {
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium leading-5 text-ink">
        {label}
        {required ? (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        ) : (
          <span className="ml-1.5 text-[12px] font-normal text-faint">необязательно</span>
        )}
      </label>
    );
  }
  return (
    <legend className="mb-1.5 text-[13px] font-medium leading-5 text-ink">
      {label}
      {required ? (
        <span className="ml-0.5 text-danger" aria-hidden>
          *
        </span>
      ) : (
        <span className="ml-1.5 text-[12px] font-normal text-faint">необязательно</span>
      )}
    </legend>
  );
}

export function RegistrationFieldsForm({
  fields,
  values,
  errors,
  onChange,
  user,
  disabled = false,
  idPrefix = "reg",
}: {
  fields: RegistrationField[];
  values: RegistrationAnswers;
  errors: Record<string, string>;
  onChange: (next: RegistrationAnswers) => void;
  user: DemoUser;
  disabled?: boolean;
  idPrefix?: string;
}) {
  if (fields.length === 0) {
    return (
      <p className="rounded-[10px] border border-dashed border-line px-4 py-3 text-[13px] leading-5 text-muted">
        Дополнительные вопросы не требуются — просто подтвердите регистрацию.
      </p>
    );
  }

  const setValue = (fieldId: string, value: AnswerValue) => {
    onChange({ ...values, [fieldId]: value });
  };

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const inputId = `${idPrefix}-${field.id}`;
        const errorId = `${inputId}-error`;
        const error = errors[field.id];
        const value = values[field.id];
        const describedBy = error ? errorId : undefined;

        if (field.type === "SHORT_TEXT" || field.type === "LONG_TEXT") {
          const text = typeof value === "string" ? value : "";
          const max = field.type === "SHORT_TEXT" ? 200 : 2000;
          return (
            <Field key={field.id} label={field.label} htmlFor={inputId} required={field.required} error={error}>
              {field.type === "SHORT_TEXT" ? (
                <Input
                  id={inputId}
                  value={text}
                  maxLength={max}
                  disabled={disabled}
                  placeholder="Ваш ответ"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={(event) => setValue(field.id, event.target.value)}
                />
              ) : (
                <Textarea
                  id={inputId}
                  rows={3}
                  value={text}
                  maxLength={max}
                  disabled={disabled}
                  placeholder="Ваш ответ"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={(event) => setValue(field.id, event.target.value)}
                />
              )}
            </Field>
          );
        }

        if (field.type === "NUMBER") {
          const text = value === null || value === undefined ? "" : String(value);
          return (
            <Field key={field.id} label={field.label} htmlFor={inputId} required={field.required} error={error}>
              <Input
                id={inputId}
                type="number"
                step="any"
                inputMode="decimal"
                value={text}
                disabled={disabled}
                placeholder="Например, 3"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => setValue(field.id, event.target.value)}
              />
            </Field>
          );
        }

        if (field.type === "SELECT") {
          const text = typeof value === "string" ? value : "";
          return (
            <Field key={field.id} label={field.label} htmlFor={inputId} required={field.required} error={error}>
              <Select
                id={inputId}
                value={text}
                disabled={disabled}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => setValue(field.id, event.target.value)}
              >
                <option value="">Выберите вариант…</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </Field>
          );
        }

        if (field.type === "DISCORD_AUTOFILL") {
          return (
            <Field
              key={field.id}
              label={field.label}
              htmlFor={inputId}
              required={field.required}
              hint="Заполняется автоматически из демо-профиля Discord."
            >
              <Input
                id={inputId}
                value={autofillValue(field, user)}
                readOnly
                tabIndex={-1}
                aria-describedby={`${inputId}-hint`}
              />
            </Field>
          );
        }

        if (field.type === "RADIO") {
          const text = typeof value === "string" ? value : "";
          return (
            <fieldset key={field.id} className="min-w-0" aria-describedby={describedBy}>
              <GroupLegend label={field.label} required={field.required} />
              <div className="grid gap-1.5">
                {(field.options ?? []).map((option) => {
                  const optionId = `${inputId}-${encodeURIComponent(option)}`;
                  const checked = text === option;
                  return (
                    <label
                      key={option}
                      htmlFor={optionId}
                      className={clsx(
                        "flex cursor-pointer items-center gap-2.5 rounded-[9px] border px-3 py-2 text-sm transition-colors",
                        checked
                          ? "border-accent bg-accent-soft text-ink"
                          : "border-line bg-elevated text-muted hover:border-line-strong hover:text-ink",
                        disabled && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        id={optionId}
                        type="radio"
                        name={`${inputId}-radio`}
                        className="checkbox"
                        value={option}
                        checked={checked}
                        disabled={disabled}
                        data-invalid={error ? "true" : undefined}
                        onChange={() => setValue(field.id, option)}
                      />
                      <span className="min-w-0 break-words">{option}</span>
                    </label>
                  );
                })}
              </div>
              <GroupError id={errorId} error={error} />
            </fieldset>
          );
        }

        if (field.type === "CHECKBOXES") {
          const selected = Array.isArray(value) ? value : [];
          return (
            <fieldset key={field.id} className="min-w-0" aria-describedby={describedBy}>
              <GroupLegend label={field.label} required={field.required} />
              <div className="grid gap-1.5">
                {(field.options ?? []).map((option) => {
                  const optionId = `${inputId}-${encodeURIComponent(option)}`;
                  const checked = selected.includes(option);
                  return (
                    <label
                      key={option}
                      htmlFor={optionId}
                      className={clsx(
                        "flex cursor-pointer items-center gap-2.5 rounded-[9px] border px-3 py-2 text-sm transition-colors",
                        checked
                          ? "border-accent bg-accent-soft text-ink"
                          : "border-line bg-elevated text-muted hover:border-line-strong hover:text-ink",
                        disabled && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        id={optionId}
                        type="checkbox"
                        className="checkbox"
                        value={option}
                        checked={checked}
                        disabled={disabled}
                        aria-invalid={error ? true : undefined}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...selected, option]
                            : selected.filter((item) => item !== option);
                          setValue(field.id, next);
                        }}
                      />
                      <span className="min-w-0 break-words">{option}</span>
                    </label>
                  );
                })}
              </div>
              <GroupError id={errorId} error={error} />
            </fieldset>
          );
        }

        if (field.type === "YES_NO") {
          const boolValue = value === true ? true : value === false ? false : null;
          const choose = (next: boolean) => {
            if (disabled) return;
            if (next === boolValue) {
              if (!field.required) setValue(field.id, null);
              return;
            }
            setValue(field.id, next);
          };
          return (
            <fieldset key={field.id} className="min-w-0" aria-describedby={describedBy}>
              <GroupLegend label={field.label} required={field.required} />
              <div className="flex flex-wrap gap-2">
                {[true, false].map((option) => {
                  const active = boolValue === option;
                  return (
                    <button
                      key={String(option)}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      data-invalid={error ? "true" : undefined}
                      onClick={() => choose(option)}
                      className={clsx(
                        "h-9 min-w-[84px] rounded-[9px] border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        active
                          ? "border-accent bg-accent-soft text-ink"
                          : "border-line bg-elevated text-muted hover:border-line-strong hover:text-ink",
                      )}
                    >
                      {option ? "Да" : "Нет"}
                    </button>
                  );
                })}
              </div>
              <GroupError id={errorId} error={error} />
            </fieldset>
          );
        }

        return null;
      })}
    </div>
  );
}
