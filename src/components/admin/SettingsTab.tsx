"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Plus,
  Save,
  ShieldCheck,
  Undo2,
  X,
  XCircle,
} from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Switch } from "@/components/ui/Form";
import { TIMEZONES } from "@/shared/constants";
import { pluralize } from "@/shared/format";
import { validateSettingsPatch } from "@/demo/validation";
import type { DemoState, PlatformSettings } from "@/demo/types";

interface RoleDraft {
  id: string;
  label: string;
}

interface SettingsDraft {
  communityName: string;
  timezone: string;
  discordGuildId: string;
  roles: RoleDraft[];
  backgroundCheckEnabled: boolean;
  interval: string;
  retries: string;
  delay: string;
}

type CheckTone = "ok" | "warn" | "fail" | "info";

interface CheckItem {
  tone: CheckTone;
  title: string;
  text: string;
}

interface CheckReport {
  at: string;
  items: CheckItem[];
}

function draftFromSettings(settings: PlatformSettings): SettingsDraft {
  return {
    communityName: settings.communityName,
    timezone: settings.timezone,
    discordGuildId: settings.discordGuildId,
    roles: settings.discordAllowedRoles.map((rule) => ({ id: rule.id, label: rule.label })),
    backgroundCheckEnabled: settings.discordBackgroundCheckEnabled,
    interval: String(settings.discordCheckIntervalMinutes),
    retries: String(settings.discordMaxRetries),
    delay: String(settings.discordRetryDelayMs),
  };
}

function parseNumberInput(value: string): number {
  const trimmed = value.trim();
  if (trimmed === "") return Number.NaN;
  return Number(trimmed.replace(",", "."));
}

function buildPatch(draft: SettingsDraft): Partial<PlatformSettings> {
  return {
    communityName: draft.communityName,
    timezone: draft.timezone,
    discordGuildId: draft.discordGuildId,
    discordAllowedRoles: draft.roles.map((rule) => ({ id: rule.id, label: rule.label })),
    discordBackgroundCheckEnabled: draft.backgroundCheckEnabled,
    discordCheckIntervalMinutes: parseNumberInput(draft.interval),
    discordMaxRetries: parseNumberInput(draft.retries),
    discordRetryDelayMs: parseNumberInput(draft.delay),
  };
}

function isDraftDirty(draft: SettingsDraft, settings: PlatformSettings): boolean {
  return (
    draft.communityName !== settings.communityName ||
    draft.timezone !== settings.timezone ||
    draft.discordGuildId !== settings.discordGuildId ||
    draft.backgroundCheckEnabled !== settings.discordBackgroundCheckEnabled ||
    draft.interval !== String(settings.discordCheckIntervalMinutes) ||
    draft.retries !== String(settings.discordMaxRetries) ||
    draft.delay !== String(settings.discordRetryDelayMs) ||
    JSON.stringify(draft.roles) !== JSON.stringify(settings.discordAllowedRoles)
  );
}

const TONE_STYLES: Record<CheckTone, { icon: typeof Info; className: string }> = {
  ok: { icon: CheckCircle2, className: "text-accent" },
  warn: { icon: AlertTriangle, className: "text-warn" },
  fail: { icon: XCircle, className: "text-danger" },
  info: { icon: Info, className: "text-info" },
};

const TONE_LABELS: Record<CheckTone, string> = {
  ok: "Успешно",
  warn: "Предупреждение",
  fail: "Ошибка",
  info: "Справка",
};

function SettingsForm({ state }: { state: DemoState }) {
  const { run } = useDemo();
  const { toast } = useToast();
  const current = state.settings;

  const [draft, setDraft] = useState<SettingsDraft>(() => draftFromSettings(current));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState<CheckReport | null>(null);

  const dirty = isDraftDirty(draft, current);
  const errorCount = Object.keys(errors).length;

  const update = (patch: Partial<SettingsDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
    setServerError(null);
    setErrors({});
    if (report) setReport(null);
  };

  const updateRole = (index: number, patch: Partial<RoleDraft>) => {
    setDraft((previous) => ({
      ...previous,
      roles: previous.roles.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)),
    }));
    setServerError(null);
    setErrors({});
    if (report) setReport(null);
  };

  const addRole = () => {
    update({ roles: [...draft.roles, { id: "", label: "" }] });
  };

  const removeRole = (index: number) => {
    update({ roles: draft.roles.filter((_, i) => i !== index) });
  };

  const resetDraft = () => {
    setDraft(draftFromSettings(current));
    setErrors({});
    setServerError(null);
    setReport(null);
  };

  const handleSave = async () => {
    if (saving) return;
    const patch = buildPatch(draft);
    const validated = validateSettingsPatch(current, patch);
    if (!validated.ok) {
      setErrors(validated.errors);
      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>('#settings-form [aria-invalid="true"]')
          ?.focus();
      });
      return;
    }
    setErrors({});
    setSaving(true);
    const result = await run({ type: "UPDATE_SETTINGS", patch: validated.value }, { silent: true });
    setSaving(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: "Настройки сохранены",
        description: dirty
          ? "Изменения применены и записаны в журнал действий."
          : "Настройки уже соответствовали сохранённым значениям.",
      });
    } else {
      setServerError(result.error.message);
      toast({ tone: "danger", title: "Не удалось сохранить настройки", description: result.error.message });
    }
  };

  const handleDemoCheck = () => {
    const patch = buildPatch(draft);
    const validated = validateSettingsPatch(current, patch);
    const nextErrors = validated.ok ? {} : validated.errors;
    const items: CheckItem[] = [];

    if (nextErrors.communityName) {
      items.push({ tone: "fail", title: "Сообщество", text: nextErrors.communityName });
    } else if (nextErrors.timezone) {
      items.push({ tone: "fail", title: "Часовой пояс", text: nextErrors.timezone });
    } else {
      items.push({
        tone: "ok",
        title: "Сообщество",
        text: `Название «${draft.communityName.trim()}» и часовой пояс ${draft.timezone} прошли проверку.`,
      });
    }

    if (nextErrors.discordGuildId) {
      items.push({ tone: "fail", title: "ID сервера Discord", text: nextErrors.discordGuildId });
    } else if (!draft.discordGuildId.trim()) {
      items.push({
        tone: "fail",
        title: "ID сервера Discord",
        text: "ID сервера не указан — в Stage B будет невозможно проверить членство и роли на сервере.",
      });
    } else {
      items.push({
        tone: "ok",
        title: "ID сервера Discord",
        text: `Формат ID ${draft.discordGuildId.trim()} корректен (17–20 цифр).`,
      });
    }

    if (nextErrors.discordAllowedRoles) {
      items.push({ tone: "fail", title: "Роли Discord", text: nextErrors.discordAllowedRoles });
    } else if (draft.roles.length === 0) {
      items.push({
        tone: "warn",
        title: "Роли Discord",
        text: draft.backgroundCheckEnabled
          ? "Разрешённые роли не заданы: доступ к панели будет определяться только по роли владельца сервера (после подключения OAuth в Stage B)."
          : "Разрешённые роли не заданы — при включении фоновой проверки доступ будет только у владельца сервера.",
      });
    } else {
      const names = draft.roles
        .map((rule) => rule.label.trim() || "без подписи")
        .join(", ");
      items.push({
        tone: "ok",
        title: "Роли Discord",
        text: `${draft.roles.length} ${pluralize(draft.roles.length, "роль", "роли", "ролей")} для проверки: ${names}.`,
      });
    }

    const timingErrors = [
      nextErrors.discordCheckIntervalMinutes,
      nextErrors.discordMaxRetries,
      nextErrors.discordRetryDelayMs,
    ].filter(Boolean);

    if (timingErrors.length > 0) {
      items.push({
        tone: "fail",
        title: "Параметры фоновой проверки",
        text: timingErrors.join(" "),
      });
    } else if (!draft.backgroundCheckEnabled) {
      items.push({
        tone: "info",
        title: "Фоновая проверка",
        text: "Выключена: членство и роли будут проверяться только при входе через Discord. Параметры интервала и повторов не используются.",
      });
    } else {
      items.push({
        tone: "ok",
        title: "Фоновая проверка",
        text: `Включена: каждые ${draft.interval} мин, повторов ${draft.retries}, задержка между попытками ${draft.delay} мс.`,
      });
    }

    items.push({
      tone: "info",
      title: "Сеть не используется",
      text: "Демо-проверка выполнена локально: запрос к Discord не отправлялся. В Stage B здесь появится GET /users/@me/guilds/{guild_id}/member и список ролей участника.",
    });

    setErrors(nextErrors);
    setReport({
      at: new Date().toLocaleTimeString("ru-RU", { hour12: false }),
      items,
    });
  };

  const summary = report
    ? {
        ok: report.items.filter((item) => item.tone === "ok").length,
        warn: report.items.filter((item) => item.tone === "warn").length,
        fail: report.items.filter((item) => item.tone === "fail").length,
      }
    : null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">Настройки платформы</h2>
        <p className="mt-0.5 max-w-[720px] text-[13px] leading-5 text-muted">
          Общие параметры сообщества и доступа через Discord. Раздел доступен только владельцу —
          остальные роли не видят эту вкладку и не могут отправлять изменения.
        </p>
      </div>

      <form
        id="settings-form"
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
            className="flex items-start gap-2.5 rounded-[12px] border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] leading-5 text-ink"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
            <div>
              <p className="font-semibold">Не удалось сохранить настройки</p>
              <p className="mt-0.5 text-muted">{serverError}</p>
            </div>
          </div>
        ) : null}

        {errorCount > 0 ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[12px] border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] leading-5 text-ink"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
            <div>
              <p className="font-semibold">
                Проверьте форму: {errorCount}{" "}
                {pluralize(errorCount, "поле требует", "поля требуют", "полей требуют")} внимания.
              </p>
              <p className="mt-0.5 text-muted">
                Ошибки отмечены под соответствующими полями. Исправьте их и повторите сохранение.
              </p>
            </div>
          </div>
        ) : null}

        <section className="card p-4 sm:p-5" aria-labelledby="settings-community-heading">
          <h3
            id="settings-community-heading"
            className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
          >
            Сообщество
          </h3>
          <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
            Отображаемое название и часовой пояс, в котором указываются даты ивентов.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Название сообщества"
              htmlFor="settings-community-name"
              required
              error={errors.communityName}
            >
              <Input
                id="settings-community-name"
                value={draft.communityName}
                disabled={saving}
                maxLength={40}
                placeholder="2DIV"
                aria-invalid={errors.communityName ? true : undefined}
                aria-describedby={errors.communityName ? "settings-community-name-error" : undefined}
                onChange={(event) => update({ communityName: event.target.value })}
              />
            </Field>

            <Field
              label="Часовой пояс"
              htmlFor="settings-timezone"
              required
              error={errors.timezone}
              hint="Используется для подсказок о времени начала ивентов."
            >
              <Select
                id="settings-timezone"
                value={draft.timezone}
                disabled={saving}
                aria-invalid={errors.timezone ? true : undefined}
                aria-describedby={errors.timezone ? "settings-timezone-error" : "settings-timezone-hint"}
                className="h-[38px] min-h-0 py-0 text-[13.5px]"
                onChange={(event) => update({ timezone: event.target.value })}
              >
                {TIMEZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>

        <section className="card p-4 sm:p-5" aria-labelledby="settings-discord-heading">
          <h3
            id="settings-discord-heading"
            className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
          >
            Доступ через Discord
          </h3>
          <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
            Сервер, роли которого дают доступ к панели, и параметры фоновой проверки членства.
          </p>

          <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-info/30 bg-info-soft px-3.5 py-2.5 text-[12.5px] leading-[18px] text-muted">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-info" aria-hidden />
            <span>
              <span className="font-medium text-ink">Демо-режим, без сети. </span>
              OAuth2, бот и фоновые проверки появятся на этапе Stage B. Сейчас значения
              сохраняются в демо-состоянии, а кнопка «Проверить (демо)» ниже проверяет только
              формат полей и ничего не отправляет в Discord.
            </span>
          </div>

          <div className="mt-4 space-y-4">
            <Field
              label="ID сервера Discord (Guild ID)"
              htmlFor="settings-guild"
              optionalLabel
              error={errors.discordGuildId}
              hint="17–20 цифр. Роли именно этого сервера проверяются при входе и фоновой проверке."
            >
              <Input
                id="settings-guild"
                value={draft.discordGuildId}
                disabled={saving}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                maxLength={20}
                placeholder="102938475610293847"
                className="font-mono text-[13px] sm:max-w-[320px]"
                aria-invalid={errors.discordGuildId ? true : undefined}
                aria-describedby={errors.discordGuildId ? "settings-guild-error" : "settings-guild-hint"}
                onChange={(event) => update({ discordGuildId: event.target.value.replace(/\s+/g, "") })}
              />
            </Field>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-medium leading-5 text-ink">Роли, дающие доступ</p>
                  <p className="mt-0.5 max-w-[560px] text-[12.5px] leading-4 text-faint">
                    ID ролей сервера (17–20 цифр) и подписи для журнала. Названия ролей нельзя
                    получить без бота, поэтому подпись вводится вручную.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden />}
                  onClick={addRole}
                >
                  Добавить роль
                </Button>
              </div>

              {draft.roles.length === 0 ? (
                <div className="mt-3 rounded-[11px] border border-dashed border-line-strong bg-subtle/40 px-3.5 py-4 text-center text-[12.5px] text-muted">
                  Роли пока не добавлены. Без ролей доступ получат только владелец сервера и
                  администраторы платформы.
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {draft.roles.map((rule, index) => (
                    <li key={index} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                      <div className="sm:w-[230px]">
                        <label htmlFor={`settings-role-id-${index}`} className="sr-only">
                          ID роли {index + 1}
                        </label>
                        <Input
                          id={`settings-role-id-${index}`}
                          value={rule.id}
                          disabled={saving}
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          maxLength={20}
                          placeholder="ID роли, например 102938475610293850"
                          className="h-9 min-h-0 py-0 font-mono text-[12.5px]"
                          aria-invalid={errors.discordAllowedRoles ? true : undefined}
                          onChange={(event) =>
                            updateRole(index, { id: event.target.value.replace(/\s+/g, "") })
                          }
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <label htmlFor={`settings-role-label-${index}`} className="sr-only">
                          Подпись роли {index + 1}
                        </label>
                        <Input
                          id={`settings-role-label-${index}`}
                          value={rule.label}
                          disabled={saving}
                          maxLength={40}
                          placeholder="Подпись, например «Администратор сервера»"
                          className="h-9 min-h-0 py-0 text-[13px]"
                          onChange={(event) => updateRole(index, { label: event.target.value })}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => removeRole(index)}
                        aria-label={`Удалить роль ${rule.label.trim() || index + 1}`}
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center self-end rounded-ctl text-faint transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {errors.discordAllowedRoles ? (
                <p
                  id="settings-roles-error"
                  className="mt-1.5 text-[12.5px] leading-4 text-danger"
                  role="alert"
                >
                  {errors.discordAllowedRoles}
                </p>
              ) : (
                <p className="mt-1.5 text-[12px] leading-4 text-faint">
                  Пустые строки не сохраняются. Повторяющиеся ID и подписи длиннее 40 символов не
                  пройдут проверку.
                </p>
              )}
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
              <div>
                <p id="settings-bgcheck-label" className="text-[13.5px] font-medium leading-5 text-ink">
                  Фоновая проверка членства и ролей
                </p>
                <p className="mt-0.5 max-w-[560px] text-[12.5px] leading-[18px] text-muted">
                  Периодически перепроверять участника в Discord и закрывать доступ, если он вышел
                  с сервера или потерял роль. Без фоновой проверки доступ проверяется только при
                  входе.
                </p>
              </div>
              <Switch
                checked={draft.backgroundCheckEnabled}
                disabled={saving}
                aria-labelledby="settings-bgcheck-label"
                onCheckedChange={(checked) => update({ backgroundCheckEnabled: checked })}
              />
            </div>

            <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
              <Field
                label="Интервал проверки, мин"
                htmlFor="settings-interval"
                error={errors.discordCheckIntervalMinutes}
                hint="От 1 до 1440 минут."
              >
                <Input
                  id="settings-interval"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  step={1}
                  value={draft.interval}
                  disabled={saving || !draft.backgroundCheckEnabled}
                  aria-invalid={errors.discordCheckIntervalMinutes ? true : undefined}
                  aria-describedby={
                    errors.discordCheckIntervalMinutes
                      ? "settings-interval-error"
                      : "settings-interval-hint"
                  }
                  onChange={(event) => update({ interval: event.target.value })}
                />
              </Field>
              <Field
                label="Количество повторов"
                htmlFor="settings-retries"
                error={errors.discordMaxRetries}
                hint="От 0 до 10 попыток при ошибке Discord."
              >
                <Input
                  id="settings-retries"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10}
                  step={1}
                  value={draft.retries}
                  disabled={saving || !draft.backgroundCheckEnabled}
                  aria-invalid={errors.discordMaxRetries ? true : undefined}
                  aria-describedby={
                    errors.discordMaxRetries ? "settings-retries-error" : "settings-retries-hint"
                  }
                  onChange={(event) => update({ retries: event.target.value })}
                />
              </Field>
              <Field
                label="Задержка повтора, мс"
                htmlFor="settings-delay"
                error={errors.discordRetryDelayMs}
                hint="От 100 до 60 000 мс."
              >
                <Input
                  id="settings-delay"
                  type="number"
                  inputMode="numeric"
                  min={100}
                  max={60000}
                  step={100}
                  value={draft.delay}
                  disabled={saving || !draft.backgroundCheckEnabled}
                  aria-invalid={errors.discordRetryDelayMs ? true : undefined}
                  aria-describedby={
                    errors.discordRetryDelayMs ? "settings-delay-error" : "settings-delay-hint"
                  }
                  onChange={(event) => update({ delay: event.target.value })}
                />
              </Field>
            </div>
            {!draft.backgroundCheckEnabled ? (
              <p className="text-[12px] leading-4 text-faint">
                Параметры интервала, повторов и задержки неактивны, пока фоновая проверка
                выключена. Их значения сохранятся и будут использоваться после включения.
              </p>
            ) : null}
          </div>
        </section>

        <div className="sticky bottom-3 z-20 flex flex-col-reverse gap-3 rounded-card border border-line bg-panel/95 px-4 py-3 shadow-[var(--shadow-panel)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-4 text-faint">
            {dirty
              ? "Есть несохранённые изменения."
              : "Все изменения сохранены в демо-состоянии."}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="ghost"
              disabled={!dirty || saving}
              leftIcon={<Undo2 className="h-4 w-4" aria-hidden />}
              onClick={resetDraft}
            >
              Сбросить изменения
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              disabled={!dirty || saving}
              leftIcon={<Save className="h-4 w-4" aria-hidden />}
            >
              Сохранить настройки
            </Button>
          </div>
        </div>
      </form>

      <section className="card p-4 sm:p-5" aria-labelledby="settings-check-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3
              id="settings-check-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Проверка настроек Discord (демо)
            </h3>
            <p className="mt-0.5 max-w-[620px] text-[12.5px] leading-[18px] text-muted">
              Локальная проверка текущих значений формы — включая несохранённые изменения. Реальные
              запросы к Discord не выполняются: OAuth2 и бот подключаются на этапе Stage B.
            </p>
          </div>
          <Button
            variant="secondary"
            size="md"
            className="flex-shrink-0 self-start"
            leftIcon={<ShieldCheck className="h-4 w-4" aria-hidden />}
            onClick={handleDemoCheck}
          >
            Проверить (демо)
          </Button>
        </div>

        {report && summary ? (
          <div className="mt-4" data-testid="settings-check-report">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
              <span className="font-medium text-ink">Проверка от {report.at}</span>
              <span className="text-muted">
                Успешно: <span className="font-semibold tabular-nums text-accent">{summary.ok}</span>
              </span>
              <span className="text-muted">
                Предупреждений:{" "}
                <span className="font-semibold tabular-nums text-warn">{summary.warn}</span>
              </span>
              <span className="text-muted">
                Ошибок: <span className="font-semibold tabular-nums text-danger">{summary.fail}</span>
              </span>
            </div>

            <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line">
              {report.items.map((item, index) => {
                const tone = TONE_STYLES[item.tone];
                const Icon = tone.icon;
                return (
                  <li key={index} className="flex items-start gap-3 px-3.5 py-2.5">
                    <Icon className={clsx("mt-0.5 h-4 w-4 flex-shrink-0", tone.className)} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
                        {item.title}
                        <span className={clsx("text-[11.5px] font-normal", tone.className)}>
                          {TONE_LABELS[item.tone]}
                        </span>
                      </p>
                      <p className="mt-0.5 break-words text-[12.5px] leading-[18px] text-muted">
                        {item.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-[11px] border border-line bg-subtle/60 px-3.5 py-3 text-[12.5px] leading-[18px] text-muted">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-faint" aria-hidden />
            <span>
              Нажмите «Проверить (демо)», чтобы увидеть список проверок формата ID сервера, ролей и
              параметров фоновой проверки. Результат появится здесь и не изменит сохранённые
              настройки.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}

export function SettingsTab({ state }: { state: DemoState }) {
  return <SettingsForm key={JSON.stringify(state.settings)} state={state} />;
}
