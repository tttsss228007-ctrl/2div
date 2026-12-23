"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ClipboardList,
  Copy,
  FlaskConical,
  MessageSquare,
  Plus,
  Save,
  ShieldCheck,
  SmilePlus,
  UserRound,
} from "lucide-react";
import { clsx } from "clsx";
import { useDemo } from "@/components/providers/DemoProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Switch, Textarea } from "@/components/ui/Form";
import { ModerationBadge, RoleBadge, StatusBadge } from "@/components/ui/StatusBadges";
import { ResetDemoButton, RoleSwitcher } from "@/components/shell/DemoControls";
import {
  canAccessAdmin,
  hasAnyCreatePermission,
  isAdminOrOwner,
} from "@/demo/permissions";
import { ROLE_LABELS } from "@/shared/constants";
import {
  formatEventDateShort,
  formatTimestamp,
} from "@/shared/format";
import {
  getActiveUser,
  getCommentCounts,
  getEventRegistrations,
  getReactionCounts,
} from "@/shared/selectors";
import type { DemoState, DemoUser } from "@/demo/types";

const BIO_MAX = 280;

function ProfileContent({ state, user }: { state: DemoState; user: DemoUser }) {
  const { run } = useDemo();
  const { toast } = useToast();
  const bioId = useId();
  const notifLabelId = useId();
  const roleSelectId = useId();

  const [bio, setBio] = useState(user.bio);
  const [bioError, setBioError] = useState<string | null>(null);
  const [savingBio, setSavingBio] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingNotif, setSavingNotif] = useState(false);

  const admin = canAccessAdmin(user);
  const canCreate = hasAnyCreatePermission(user, state.categories);
  const myRegistrations = state.registrations
    .filter((registration) => registration.userId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const myEvents = state.events
    .filter((event) => event.authorId === user.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const myComments = state.comments.filter((comment) => comment.authorId === user.id);
  const myReactions = state.reactions.filter((reaction) => reaction.userId === user.id);

  const trimmedBio = bio.trim();
  const bioDirty = trimmedBio !== user.bio;
  const bioOver = bio.trim().length > BIO_MAX;

  const handleCopyDiscordId = async () => {
    try {
      await navigator.clipboard.writeText(user.discordId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast({ tone: "success", title: "Discord ID скопирован", description: user.discordId });
    } catch {
      toast({
        tone: "warning",
        title: "Не удалось скопировать автоматически",
        description: `Discord ID: ${user.discordId}`,
      });
    }
  };

  const handleSaveBio = async () => {
    if (savingBio) return;
    if (trimmedBio.length > BIO_MAX) {
      setBioError(`Биография не должна превышать ${BIO_MAX} символов.`);
      return;
    }
    setBioError(null);
    setSavingBio(true);
    const result = await run({ type: "UPDATE_PROFILE", bio: trimmedBio });
    setSavingBio(false);
    if (result.ok) {
      setBio(trimmedBio);
      toast({
        tone: "success",
        title: "Профиль обновлён",
        description: trimmedBio ? "Новая биография сохранена." : "Биография очищена.",
      });
    } else {
      setBioError(result.error.message);
    }
  };

  const handleToggleNotifications = async (enabled: boolean) => {
    if (savingNotif) return;
    setSavingNotif(true);
    const result = await run({ type: "SET_NOTIFICATIONS_ENABLED", enabled }, { silent: true });
    setSavingNotif(false);
    if (result.ok) {
      toast({
        tone: "success",
        title: enabled ? "Уведомления включены" : "Уведомления отключены",
        description: enabled
          ? "Вы снова будете получать уведомления сообщества."
          : "Новые уведомления не будут показываться в колокольчике, пока вы их не включите.",
      });
    } else {
      toast({ tone: "danger", title: "Не удалось изменить настройку", description: result.error.message });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={user.displayName} color={user.avatarColor} size="lg" />
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-faint">
              Профиль участника
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-9">
                {user.displayName}
              </h1>
              <RoleBadge role={user.role} />
            </div>
            <p className="mt-0.5 text-[13px] text-muted">
              @{user.username} · в сообществе с {formatTimestamp(user.createdAt, false)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin ? (
            <Link href="/admin" className={buttonClasses("secondary", "md")}>
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Администрирование
            </Link>
          ) : null}
          <Link href="/events" className={buttonClasses("ghost", "md")}>
            <CalendarDays className="h-4 w-4" aria-hidden />
            К афише
          </Link>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <section className="card p-4 sm:p-5" aria-labelledby="profile-account-heading">
            <h2
              id="profile-account-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Учётная запись
            </h2>
            <p className="mt-0.5 text-[12.5px] leading-4 text-faint">
              Демо-профиль без входа через Discord
            </p>

            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-faint">Отображаемое имя</dt>
                <dd className="truncate font-medium text-ink">{user.displayName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-faint">Discord</dt>
                <dd className="truncate font-medium text-ink">@{user.username}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-faint">Роль</dt>
                <dd>
                  <RoleBadge role={user.role} />
                </dd>
              </div>
              <div>
                <dt className="text-faint">Discord ID</dt>
                <dd className="mt-1.5 flex items-center gap-2">
                  <code
                    data-testid="profile-discord-id"
                    className="min-w-0 flex-1 truncate rounded-[9px] border border-line bg-subtle px-2.5 py-1.5 font-mono text-[12.5px] text-ink"
                  >
                    {user.discordId}
                  </code>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopyDiscordId()}
                    leftIcon={
                      copied ? (
                        <Check className="h-3.5 w-3.5 text-accent" aria-hidden />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                      )
                    }
                  >
                    {copied ? "Скопировано" : "Копировать"}
                  </Button>
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5 text-[12px] leading-[17px] text-muted">
              <UserRound className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-faint" aria-hidden />
              <span>
                В продакшене эти данные придут из Discord OAuth2 (`identify`), а роль — из ролей
                сервера через `guilds.members.read`.
              </span>
            </div>
          </section>

          <section className="card p-4 sm:p-5" aria-labelledby="profile-stats-heading">
            <h2
              id="profile-stats-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              Моя активность
            </h2>
            <dl className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11.5px] text-faint">
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden />
                  Заявки
                </dt>
                <dd className="mt-1 text-[20px] font-semibold leading-6 tabular-nums text-ink">
                  {myRegistrations.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11.5px] text-faint">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                  Организовано
                </dt>
                <dd className="mt-1 text-[20px] font-semibold leading-6 tabular-nums text-ink">
                  {myEvents.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11.5px] text-faint">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                  Комментарии
                </dt>
                <dd className="mt-1 text-[20px] font-semibold leading-6 tabular-nums text-ink">
                  {myComments.length}
                </dd>
              </div>
              <div className="rounded-[10px] border border-line bg-subtle/60 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11.5px] text-faint">
                  <SmilePlus className="h-3.5 w-3.5" aria-hidden />
                  Реакции
                </dt>
                <dd className="mt-1 text-[20px] font-semibold leading-6 tabular-nums text-ink">
                  {myReactions.length}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card p-4 sm:p-5" aria-labelledby="profile-demo-heading">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-accent" aria-hidden />
              <h2
                id="profile-demo-heading"
                className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
              >
                Демо-управление
              </h2>
            </div>
            <p className="mt-0.5 text-[12.5px] leading-4 text-faint">
              Переключайте профиль, чтобы проверить права ролей. Данные общие для всех профилей.
            </p>
            <label htmlFor={roleSelectId} className="mt-3.5 block text-[12px] text-faint">
              Смотреть как
            </label>
            <RoleSwitcher id={roleSelectId} className="mt-1" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ResetDemoButton variant="secondary" size="sm" />
            </div>
            <p className="mt-2.5 text-[12px] leading-[17px] text-faint">
              Текущая роль: {ROLE_LABELS[user.role].toLowerCase()}.
              {isAdminOrOwner(user)
                ? " Вам доступны модерация и управление сообществом."
                : " Создание и публикация зависят от правил категории."}
            </p>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section className="card p-4 sm:p-5" aria-labelledby="profile-about-heading">
            <h2
              id="profile-about-heading"
              className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
            >
              О себе и уведомления
            </h2>
            <p className="mt-0.5 text-[12.5px] leading-4 text-muted">
              Короткая заметка видна в профиле, а настройка уведомлений управляет колокольчиком в
              шапке.
            </p>

            <div className="mt-4">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label htmlFor={bioId} className="text-[13px] font-medium leading-5 text-ink">
                  Биография
                </label>
                <span
                  className={clsx(
                    "text-[12px] tabular-nums",
                    bioOver ? "font-medium text-danger" : "text-faint",
                  )}
                >
                  {trimmedBio.length} / {BIO_MAX}
                </span>
              </div>
              <Textarea
                id={bioId}
                value={bio}
                rows={4}
                maxLength={BIO_MAX}
                disabled={savingBio}
                placeholder="Чем увлекаетесь, в какие игры играете, какие ивенты вам интересны…"
                aria-invalid={bioError || bioOver ? true : undefined}
                aria-describedby={bioError ? `${bioId}-error` : `${bioId}-hint`}
                onChange={(event) => {
                  setBio(event.target.value);
                  setBioError(null);
                }}
              />
              {bioError ? (
                <p id={`${bioId}-error`} className="mt-1.5 text-[12.5px] leading-4 text-danger" role="alert">
                  {bioError}
                </p>
              ) : (
                <p id={`${bioId}-hint`} className="mt-1.5 text-[12.5px] leading-4 text-faint">
                  До {BIO_MAX} символов. Пустая биография скрывает блок «О себе».
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  loading={savingBio}
                  disabled={!bioDirty || bioOver}
                  leftIcon={<Save className="h-3.5 w-3.5" aria-hidden />}
                  onClick={() => void handleSaveBio()}
                >
                  Сохранить биографию
                </Button>
                {bioDirty ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={savingBio}
                    onClick={() => {
                      setBio(user.bio);
                      setBioError(null);
                    }}
                  >
                    Отменить изменения
                  </Button>
                ) : (
                  <span className="text-[12px] text-faint">Изменений нет</span>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[9px] bg-subtle text-muted">
                  {user.notificationsEnabled ? (
                    <Bell className="h-4 w-4" aria-hidden />
                  ) : (
                    <BellOff className="h-4 w-4" aria-hidden />
                  )}
                </span>
                <div>
                  <p id={notifLabelId} className="text-[13.5px] font-medium leading-5 text-ink">
                    Уведомления сообщества
                  </p>
                  <p className="mt-0.5 max-w-[460px] text-[12.5px] leading-[18px] text-muted">
                    {user.notificationsEnabled
                      ? "Вы получаете уведомления о модерации, заявках, комментариях и ролях."
                      : "Уведомления отключены: колокольчик в шапке не показывает новые события, пока вы не включите их снова."}
                  </p>
                </div>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2.5 self-start sm:self-center">
                <span className="text-[12.5px] font-medium text-muted">
                  {user.notificationsEnabled ? "Включены" : "Отключены"}
                </span>
                <Switch
                  checked={user.notificationsEnabled}
                  disabled={savingNotif}
                  aria-labelledby={notifLabelId}
                  onCheckedChange={(checked) => void handleToggleNotifications(checked)}
                />
              </div>
            </div>
          </section>

          <section className="card overflow-hidden" aria-labelledby="profile-registrations-heading">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div>
                <h2
                  id="profile-registrations-heading"
                  className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
                >
                  Мои заявки
                </h2>
                <p className="mt-0.5 text-[12.5px] text-faint">
                  Ивенты, куда вы записаны как участник
                </p>
              </div>
              <Badge tone="neutral">{myRegistrations.length}</Badge>
            </div>

            {myRegistrations.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Вы пока никуда не записывались"
                description="Откройте афишу, выберите ивент с включённой регистрацией и заполните форму."
                compact
                className="m-4 border-0"
                action={
                  <Link href="/events" className={buttonClasses("secondary", "sm")}>
                    Открыть афишу
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {myRegistrations.map((registration) => {
                  const event = state.events.find((candidate) => candidate.id === registration.eventId);
                  if (!event) return null;
                  const total = getEventRegistrations(state, event.id).length;
                  const comments = getCommentCounts(state).get(event.id) ?? 0;
                  const reactions = getReactionCounts(state).get(event.id) ?? 0;
                  const position =
                    getEventRegistrations(state, event.id)
                      .slice()
                      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                      .findIndex((item) => item.id === registration.id) + 1;
                  return (
                    <li key={registration.id}>
                      <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={event.status} />
                            {event.status === "DRAFT" ? (
                              <ModerationBadge state={event.moderationState} />
                            ) : null}
                            <span className="text-[12px] text-faint">
                              Заявка №{position} · {formatTimestamp(registration.createdAt, false)}
                            </span>
                          </div>
                          <Link
                            href={`/events?event=${event.id}`}
                            className="mt-1 block truncate text-[14px] font-semibold tracking-[-0.01em] text-ink transition-colors hover:text-accent"
                          >
                            {event.title}
                          </Link>
                          <p className="mt-0.5 text-[12.5px] text-muted">
                            {formatEventDateShort(event.date, event.time)}
                            {event.registrationEnabled
                              ? event.registrationLimit !== null
                                ? ` · заявок ${total} / ${event.registrationLimit}`
                                : ` · заявок ${total}`
                              : " · свободный вход"}
                            {` · комментариев ${comments} · реакций ${reactions}`}
                            {registration.updatedAt !== registration.createdAt
                              ? ` · обновлена ${formatTimestamp(registration.updatedAt, false)}`
                              : ""}
                          </p>
                        </div>
                        <Link
                          href={`/events?event=${event.id}`}
                          className={buttonClasses("secondary", "sm", "flex-shrink-0 self-start sm:self-center")}
                        >
                          Открыть ивент
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden" aria-labelledby="profile-events-heading">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div>
                <h2
                  id="profile-events-heading"
                  className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
                >
                  Мои ивенты
                </h2>
                <p className="mt-0.5 text-[12.5px] text-faint">
                  Ивенты, где вы указаны организатором
                </p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <Badge tone="neutral">{myEvents.length}</Badge>
                {canCreate ? (
                  <Link href="/events/new" className={buttonClasses("secondary", "sm")}>
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    Создать
                  </Link>
                ) : null}
              </div>
            </div>

            {myEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Вы ещё не организовывали ивенты"
                description={
                  canCreate
                    ? "Создайте первый ивент: выберите категорию, заполните описание и настройте форму регистрации."
                    : "В текущих категориях участники не могут создавать ивенты. Смените демо-профиль или настройки категорий."
                }
                compact
                className="m-4 border-0"
                action={
                  canCreate ? (
                    <Link href="/events/new" className={buttonClasses("primary", "sm")}>
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Создать ивент
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {myEvents.map((event) => {
                  const total = getEventRegistrations(state, event.id).length;
                  const limit = event.registrationLimit;
                  const comments = getCommentCounts(state).get(event.id) ?? 0;
                  const reactions = getReactionCounts(state).get(event.id) ?? 0;
                  return (
                    <li key={event.id}>
                      <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={event.status} />
                            {event.status === "DRAFT" ? (
                              <ModerationBadge state={event.moderationState} />
                            ) : null}
                            <span className="text-[12px] text-faint">
                              {formatEventDateShort(event.date, event.time)}
                            </span>
                          </div>
                          <Link
                            href={`/events?event=${event.id}`}
                            className="mt-1 block truncate text-[14px] font-semibold tracking-[-0.01em] text-ink transition-colors hover:text-accent"
                          >
                            {event.title}
                          </Link>
                          <p className="mt-0.5 text-[12.5px] text-muted">
                            {event.registrationEnabled
                              ? limit !== null
                                ? `Заявки ${total} / ${limit}`
                                : `Заявок: ${total}`
                              : "Свободный вход"}
                            {` · комментариев ${comments} · реакций ${reactions} · обновлён ${formatTimestamp(event.updatedAt, false)}`}
                          </p>
                        </div>
                        <Link
                          href={`/events?event=${event.id}`}
                          className={buttonClasses("secondary", "sm", "flex-shrink-0 self-start sm:self-center")}
                        >
                          Открыть
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export function ProfileView() {
  const { state } = useDemo();
  if (!state) return null;
  const user = getActiveUser(state);
  return <ProfileContent key={user.id} state={state} user={user} />;
}
