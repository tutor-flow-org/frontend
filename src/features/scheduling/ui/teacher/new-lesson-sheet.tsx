import { FormError } from "@/shared/cabinet/ui/form-error";
import { timezoneLabel } from "../../../../shared/dates/instant";
import { addDays } from "../../../../shared/dates/dates";
import { useId, useRef, useState, type ReactNode } from "react";
import { useLessonFocus } from "../lesson-details";

import { LessonParticipant, LessonProfileSelect } from "./lesson-participant";
import { RecurrenceFields } from "./recurrence-fields";
import { recurrenceInput, type RecurrenceDraft } from "../../model/recurrence-draft";
import { lessonsApi, lessonWarning, type LiveLesson } from "../../api/lessons";
import { groupsApi } from "../../../groups/api/groups";
import { teachingSettingsApi } from "../../../identity/settings/api/teaching-settings";
import { useSessionQueries, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { profilesApi } from "../../../students/api/profiles-api";
import type { TeacherCard } from "../../../students/api/students";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import {
  attemptKey,
  liveDraftErrors,
  MAX_SERIES_COUNT,
  MAX_LIVE_DURATION,
  MIN_LIVE_DURATION,
  MIN_SERIES_COUNT,
  TITLE_MAX,
  type LiveDraft,
  type LiveDraftError,
} from "../../model/live-lesson";
import { TIME_STEP_MIN } from "../../model/new-lesson";
import { lessonPricing, type ParticipantDraft } from "../../model/lesson-pricing";
import { formatDayMonth } from "../../../../shared/dates/dates";
import styles from "../../../../styles/new-lesson-sheet.module.css";
import { nowIn, zonedToUtc } from "../../../../shared/dates/zoned";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import { Input } from "@/shared/ui/kit/input";
import "@fontsource/nunito/900.css";
import { BookOpen, CalendarDays, Users, UserPlus, Plus, type LucideIcon } from "lucide-react";
import { StudentCombobox } from "../student-combobox";
import { cardColor } from "@/shared/cabinet/model/card-color";
import { initialsOf } from "../../../students/model/new-student";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/kit/dialog";

const text = cabinet.teacher.schedule.live.create;

const DEFAULT_DURATION = 60;
const DEFAULT_COUNT = 8;
const DEFAULT_START = "16:00";
const rubles = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

export type LiveLessonSeed = { date: string; start?: string; cardId?: string };

type Props = {
  seed: LiveLessonSeed | null;
  cards: TeacherCard[];
  timeZone: string;
  onClose: () => void;
  onCreated: (lessons: LiveLesson[]) => void;
};

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children:
    ReactNode | ((props: { "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode);
}) {
  const messageId = useId();
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {typeof children === "function"
        ? children({ "aria-invalid": !!error, "aria-describedby": error ? messageId : undefined })
        : children}
      {hint && <span className={styles.hint}>{hint}</span>}
      {error && (
        <span id={messageId} className={styles.error}>
          {error}
        </span>
      )}
    </label>
  );
}

function Block({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.block}>
      <div className={styles.blockTitle}>
        <h3>
          <span>
            <Icon size={19} aria-hidden="true" />
          </span>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Form({
  seed,
  cards,
  timeZone,
  onClose,
  onCreated,
  busy,
  onBusyChange,
}: Props & { seed: LiveLessonSeed; busy: boolean; onBusyChange: (busy: boolean) => void }) {
  const { notify } = useNotifier();
  // Карточка ученика существует независимо от регистрации его аккаунта (UC-005).
  const linked = cards.filter((card) => card.status === "active");
  const { today, now } = nowIn(timeZone);
  const date = seed.date < today ? today : seed.date;
  const defaultDate =
    date === today && !seed.start && DEFAULT_START <= now ? addDays(today, 1) : date;
  const [draftInput, setDraft] = useState<LiveDraft>({
    cardId: linked.some((card) => card.id === seed.cardId)
      ? (seed.cardId ?? null)
      : linked.length === 1
        ? (linked[0]?.id ?? null)
        : null,
    title: "",
    date: defaultDate,
    start: seed.start ?? DEFAULT_START,
    durationMin: DEFAULT_DURATION,
    repeat: false,
    count: DEFAULT_COUNT,
  });
  const [price, setPrice] = useState("");
  const [groupId, setGroupId] = useState("");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [additional, setAdditional] = useState<Record<string, ParticipantDraft>>({});
  const [recurrence, setRecurrence] = useState<RecurrenceDraft>({
    frequency: "weekly",
    interval: 1,
    end: "count",
    until: "",
    slots: [],
    skipNonexistent: false,
  });
  const [ambiguousTime, setAmbiguousTime] = useState<"" | "earlier" | "later">("");
  const [durationTouched, setDurationTouched] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const settings = useSessionQuery(keys.teachingSettings, teachingSettingsApi.get);
  const groupQuery = useSessionQuery(keys.groupList, groupsApi.list);
  const cardId = draftInput.cardId ?? "";
  const profileQuery = useSessionQuery(
    keys.cardProfiles(cardId),
    (signal) => profilesApi.list(cardId, signal),
    !!cardId && !groupId,
  );
  const extras = linked.flatMap(({ id }) =>
    !groupId && id !== cardId && additional[id] ? [[id, additional[id]] as const] : [],
  );
  const extraQueries = useSessionQueries(
    extras.map(([id]) => ({
      key: keys.cardProfiles(id),
      load: (signal) => profilesApi.list(id, signal),
    })),
  );
  const defaultPrice = settings.data?.default_price?.amount ?? null;
  const groups = (groupQuery.data ?? []).filter((group) => !group.archived);
  const profiles = groupId ? [] : (profileQuery.data ?? []);
  const draft = {
    ...draftInput,
    durationMin: durationTouched
      ? draftInput.durationMin
      : (settings.data?.duration_minutes ?? draftInput.durationMin),
  };
  const profileQueries = groupId ? [] : [profileQuery, ...extraQueries];
  const failedProfiles = profileQueries.filter((query) => query.isError);
  const lookupFailure = settings.error ?? groupQuery.error ?? failedProfiles[0]?.error;
  const lookupError = lookupFailure ? describeError(lookupFailure) : "";
  const form = useRef<HTMLFormElement>(null);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<{ key: string; payload: string } | null>(null);

  const errors = liveDraftErrors(
    {
      ...draft,
      count: recurrence.end === "count" ? draft.count : DEFAULT_COUNT,
      cardId: groupId || draft.cardId,
    },
    today,
    now,
  );
  const primary = lessonPricing({ profileId, price }, profiles, defaultPrice);
  const extraParticipants = extras.map(([cardId, value], index) => {
    const profiles = extraQueries[index]?.data ?? [];
    return { cardId, value, profiles, pricing: lessonPricing(value, profiles, defaultPrice) };
  });
  const extraByCard = new Map(extraParticipants.map((part) => [part.cardId, part]));
  const pricing = [primary, ...extraParticipants.map((participant) => participant.pricing)];
  const profilesLoading = !!cardId && profileQueries.some((query) => query.isPending);
  const pricePending = primary.needsProfileChoice || profilesLoading || profileQuery.isError;
  const priceValid =
    !!groupId ||
    (!!cardId &&
      profileQueries.every((query) => query.data !== undefined) &&
      pricing.every((part) => !part.needsProfileChoice && part.amount !== null));
  const total =
    !groupId && priceValid
      ? pricing.reduce((cents, part) => cents + Math.round(Number(part.amount) * 100), 0) / 100
      : null;
  const errorOf = (error: LiveDraftError) =>
    tried && errors.includes(error) ? text.errors[error] : undefined;
  const update = (patch: Partial<LiveDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure(null);
  };

  const seriesInput = () => ({
    cardId: draft.cardId ?? "",
    firstLocalStart: `${draft.date}T${draft.start}`,
    timezone: timeZone,
    count: draft.count,
    durationMinutes: draft.durationMin,
  });

  const submit = async () => {
    setTried(true);
    if (busy || createdSeries || profilesLoading) return;
    if (errors.length > 0 || !priceValid) {
      if (!priceValid && extras.length) setShowExtras(true);
      requestAnimationFrame(() => {
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus();
      });
      return;
    }
    let startsAt: string;
    let rule: ReturnType<typeof recurrenceInput> | undefined;
    try {
      startsAt = zonedToUtc(draft.date, draft.start, timeZone, ambiguousTime || undefined);
      if (draft.repeat)
        rule = {
          ...recurrenceInput(recurrence, draft.count, draft.date),
          ...(ambiguousTime ? { ambiguous_time: ambiguousTime } : {}),
        };
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Проверьте время.");
      return;
    }
    const participantInput = (cardId: string, part: typeof primary) => ({
      cardId,
      price: part.amount ?? undefined,
      profileId: part.profile?.id,
    });
    const recipients = groupId
      ? { groupId }
      : extraParticipants.length
        ? {
            participants: [
              participantInput(cardId, primary),
              ...extraParticipants.map(({ cardId, pricing }) => participantInput(cardId, pricing)),
            ],
          }
        : {
            price: primary.amount ?? undefined,
            profileId: primary.profile?.id,
          };
    const payload = JSON.stringify({
      ...draft,
      title: draft.title.trim(),
      timeZone,
      recipients,
      confirmation,
      rule,
    });
    const next = attemptKey(attempt, payload, () => crypto.randomUUID());
    setAttempt(next);
    onBusyChange(true);
    setFailure(null);
    try {
      const single = {
        cardId: draft.cardId ?? "",
        startsAt,
        timezone: timeZone,
        durationMinutes: draft.durationMin,
        title: draft.title.trim(),
        clientRequestId: next.key,
        ...recipients,
        confirmation,
      };
      if (draft.repeat) {
        const result = await lessonsApi.createSeries({
          ...seriesInput(),
          title: draft.title.trim(),
          clientRequestId: next.key,
          ...recipients,
          confirmation,
          recurrence: rule,
        });
        notify(
          `Серия сохранена. В ближайшем окне: ${result.lessons.length} занятий. Конфликтов: ${result.conflicts.length}.`,
        );
        if (result.conflicts.length || result.loadError) {
          setFailure(
            result.loadError
              ? `Серия уже сохранена. Загрузить занятия не удалось: ${result.loadError}. Обновите расписание.`
              : `Не подготовлены даты: ${result.conflicts.map((item) => `${item.local_date} ${item.local_time}`).join(", ")}. Серия уже сохранена.`,
          );
          // Закрытие формы после ознакомления исключает повторное создание серии.
          setCreatedSeries(result.lessons);
        } else onCreated(result.lessons);
      } else {
        const created = await lessonsApi.create(single);
        notify(lessonWarning(created) ?? text.created);
        onCreated([created]);
      }
    } catch (error) {
      setFailure(`${describeError(error)} Данные остались в форме. Можно повторить отправку.`);
    } finally {
      onBusyChange(false);
    }
  };
  const [createdSeries, setCreatedSeries] = useState<LiveLesson[] | null>(null);

  return (
    <form
      ref={form}
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <DialogHeader className={styles.header}>
        <DialogTitle className="m-0 font-[family-name:var(--font-display)] text-2xl leading-tight font-black">
          {text.title}
        </DialogTitle>
        <DialogDescription className="m-0 text-sm font-semibold">
          Ученики увидят занятие в своём расписании.
        </DialogDescription>
      </DialogHeader>

      <div className={styles.scroller}>
        <fieldset disabled={busy || Boolean(createdSeries)} className={styles.body}>
          <Block
            icon={Users}
            title="Участники"
            action={
              !groupId &&
              linked.some((card) => card.id !== draft.cardId) && (
                <button
                  type="button"
                  className={styles.add}
                  aria-expanded={showExtras}
                  onClick={() => setShowExtras((open) => !open)}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  {showExtras
                    ? "Свернуть"
                    : extras.length
                      ? `Ещё учеников · ${extras.length}`
                      : "Добавить ученика"}
                </button>
              )
            }
          >
            {groups.length > 0 && (
              <Field label="Группа (необязательно)">
                <select
                  className="w-full rounded-xl border bg-card p-2 text-sm"
                  value={groupId}
                  onChange={(event) => setGroupId(event.target.value)}
                >
                  <option value="">Индивидуальный урок</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {!groupId && (
              <div className={styles.people}>
                {linked.length === 0 ? (
                  <p className="m-0 rounded-xl border border-dashed p-4 text-sm font-semibold text-muted-foreground">
                    {text.noStudents}
                  </p>
                ) : (
                  <Field label={text.student} error={errorOf("student")}>
                    {(accessibility) => (
                      <StudentCombobox
                        required
                        {...accessibility}
                        students={linked.map(({ id, name }) => ({
                          id,
                          name,
                          initials: initialsOf(name),
                          color: cardColor(id),
                        }))}
                        value={draft.cardId}
                        onChange={(cardId) => {
                          if (!cardId) return;
                          setProfileId(null);
                          setPrice("");
                          update({ cardId });
                        }}
                      />
                    )}
                  </Field>
                )}
                {profiles.length > 0 && (
                  <Field
                    label="Учебный профиль"
                    error={
                      tried && primary.needsProfileChoice ? "Выберите профиль ученика" : undefined
                    }
                  >
                    {(accessibility) => (
                      <LessonProfileSelect
                        {...accessibility}
                        profiles={profiles}
                        profileId={primary.profile?.id ?? (profileId === "" ? "" : null)}
                        onChange={setProfileId}
                      />
                    )}
                  </Field>
                )}
                <Field
                  label="Стоимость урока, ₽"
                  hint={
                    pricePending
                      ? undefined
                      : primary.inherited !== null
                        ? undefined
                        : "Укажите стоимость, 0 — бесплатный урок"
                  }
                  error={
                    tried && !!cardId && !pricePending && primary.amount === null
                      ? "Укажите сумму в рублях"
                      : undefined
                  }
                >
                  {(accessibility) => (
                    <Input
                      {...accessibility}
                      inputMode="decimal"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder={
                        pricePending
                          ? ""
                          : primary.inherited === null
                            ? "0"
                            : rubles.format(Number(primary.inherited))
                      }
                    />
                  )}
                </Field>
              </div>
            )}
            {lookupError && (
              <div role="alert" tabIndex={-1} className={styles.error}>
                <p>
                  {failedProfiles.length
                    ? "Не удалось загрузить учебные профили."
                    : "Не удалось загрузить настройки занятия."}{" "}
                  {lookupError}
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    for (const query of [settings, groupQuery, ...failedProfiles]) {
                      if (query.isError) void query.refetch();
                    }
                  }}
                >
                  Повторить загрузку
                </Button>
              </div>
            )}
            {profilesLoading && (
              <p role="status" className="text-sm">
                Загрузка профилей…
              </p>
            )}
            {!groupId && showExtras && (
              <div className={styles.additional}>
                <p className="m-0 text-sm text-muted-foreground">
                  Добавьте учеников в это занятие без создания постоянной группы. Стоимость и
                  профиль можно выбрать для каждого.
                </p>
                {linked
                  .filter((card) => card.id !== draft.cardId)
                  .map((card) => {
                    const part = extraByCard.get(card.id);
                    return (
                      <div key={card.id}>
                        <label className="flex items-center gap-2 text-sm font-bold">
                          <input
                            type="checkbox"
                            checked={!!additional[card.id]}
                            onChange={(event) =>
                              setAdditional((current) => {
                                const next = { ...current };
                                if (event.target.checked)
                                  next[card.id] = { price: "", profileId: null };
                                else delete next[card.id];
                                return next;
                              })
                            }
                          />
                          {card.name}
                        </label>
                        {part && (
                          <LessonParticipant
                            name={card.name}
                            value={part.value}
                            profiles={part.profiles}
                            pricing={part.pricing}
                            onChange={(value) =>
                              setAdditional((current) => ({ ...current, [card.id]: value }))
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                {tried &&
                  extraParticipants.some(
                    ({ pricing }) => pricing.needsProfileChoice || pricing.amount === null,
                  ) && (
                    <p role="alert" tabIndex={-1} className={styles.error}>
                      Проверьте профиль и стоимость для каждого участника.
                    </p>
                  )}
              </div>
            )}
          </Block>
          <Block
            icon={CalendarDays}
            title="Дата и время"
            action={
              <details className={styles.zone}>
                <summary>{timezoneLabel(timeZone)}</summary>{" "}
                <label className="grid gap-1 text-sm font-bold">
                  Если время повторяется при переводе часов
                  <select
                    className="w-full rounded-xl border bg-card p-2 text-sm"
                    value={ambiguousTime}
                    onChange={(event) =>
                      setAmbiguousTime(event.target.value as typeof ambiguousTime)
                    }
                  >
                    <option value="">Потребовать уточнение</option>
                    <option value="earlier">Первое вхождение</option>
                    <option value="later">Второе вхождение</option>
                  </select>
                </label>
              </details>
            }
          >
            <div className={styles.dateTime}>
              <Field
                label={text.date}
                error={!draft.date ? errorOf("date") : (errorOf("past") ?? errorOf("future"))}
              >
                {(accessibility) => (
                  <Input
                    {...accessibility}
                    type="date"
                    value={draft.date}
                    min={draft.recorded ? undefined : today}
                    max={draft.recorded ? today : undefined}
                    onChange={(event) => update({ date: event.target.value })}
                  />
                )}
              </Field>
              <Field label={text.time} error={!draft.start ? errorOf("date") : undefined}>
                {(accessibility) => (
                  <Input
                    {...accessibility}
                    type="time"
                    step={TIME_STEP_MIN * 60}
                    value={draft.start}
                    onChange={(event) => update({ start: event.target.value })}
                  />
                )}
              </Field>
              <Field label={text.duration} error={errorOf("duration")}>
                {(accessibility) => (
                  <Input
                    {...accessibility}
                    type="number"
                    inputMode="numeric"
                    min={MIN_LIVE_DURATION}
                    max={MAX_LIVE_DURATION}
                    step={1}
                    value={draft.durationMin || ""}
                    onChange={(event) => {
                      setDurationTouched(true);
                      update({ durationMin: Number(event.target.value) });
                    }}
                  />
                )}
              </Field>
            </div>
            {!draft.recorded && (
              <label className={styles.toggle}>
                <input
                  type="checkbox"

                  checked={draft.repeat}
                  onChange={(event) => update({ repeat: event.target.checked })}
                />
                {recurrence.frequency === "weekly" && recurrence.interval === 1
                  ? text.repeat
                  : "Повторять занятие"}
              </label>
            )}

            {draft.repeat && !draft.recorded && (
              <div className="grid gap-3 rounded-xl border bg-secondary/40 p-3">
                {recurrence.end === "count" && (
                  <Field
                    label={text.count}
                    hint={text.countHint(MAX_SERIES_COUNT)}
                    error={errorOf("count")}
                  >
                    {(accessibility) => (
                      <Input
                        {...accessibility}
                        type="number"
                        inputMode="numeric"
                        min={MIN_SERIES_COUNT}
                        max={MAX_SERIES_COUNT}
                        value={draft.count || ""}
                        onChange={(event) => update({ count: Number(event.target.value) })}
                      />
                    )}
                  </Field>
                )}
                <RecurrenceFields
                  value={recurrence}
                  date={draft.date}
                  start={draft.start}
                  duration={draft.durationMin}
                  onChange={setRecurrence}
                />
                <p className="m-0 text-xs text-muted-foreground">
                  Сервер проверит пересечения при сохранении серии.
                </p>
              </div>
            )}
          </Block>
          <Block icon={BookOpen} title="Детали урока">
            <Field label={text.topic + " · необязательно"}>
              <Input
                value={draft.title}
                maxLength={TITLE_MAX}
                placeholder={text.topicPlaceholder}
                onChange={(event) => update({ title: event.target.value })}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmation}
                onChange={(event) => setConfirmation(event.target.checked)}
              />
              Запросить подтверждение участия
            </label>
          </Block>
          {failure && <FormError>{failure}</FormError>}
        </fieldset>
      </div>

      <DialogFooter className={styles.footer}>
        <div className={styles.summary} aria-label="Итог урока">
          <b>
            {draft.date ? formatDayMonth(draft.date) : "Выберите дату"}, {draft.start || "—"} ·{" "}
            {draft.durationMin || "—"} мин
          </b>
          <small>
            {groupId
              ? groups.find((group) => group.id === groupId)?.name
              : linked.find((card) => card.id === draft.cardId)?.name || text.chooseStudent}
            {!groupId && extras.length > 0 && ` + ${extras.length}`}
            {draft.repeat && " · серия занятий"}
            {total !== null && ` · ${rubles.format(total)} ₽`}
          </small>
        </div>
        <div className={styles.actions}>
          <Button
            type="button"
            disabled={busy}
            onClick={() => (createdSeries ? onCreated(createdSeries) : onClose())}
          >
            {text.cancel}
          </Button>
          {createdSeries ? (
            <Button type="button" variant="primary" onClick={() => onCreated(createdSeries)}>
              К расписанию
            </Button>
          ) : (
            <Button
              type="submit"
              icon={Plus}
              variant="primary"
              loading={busy}
              disabled={
                profilesLoading ||
                failedProfiles.some((query) => !query.data) ||
                (!groupId && linked.length === 0)
              }
            >
              {draft.repeat
                ? recurrence.end === "count"
                  ? text.submitSeries(draft.count)
                  : "Создать серию"
                : text.submit}
            </Button>
          )}
        </div>
      </DialogFooter>
    </form>
  );
}

/** Новый урок или серия: прежнее оформление кабинета и действующий HTTP-сценарий. */
export function NewLessonSheet(props: Props) {
  const { seed, onClose } = props;
  const focus = useLessonFocus();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={seed !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        {...focus}
        overlayClassName={styles.overlay}
        className={`${styles.panel} flex flex-col gap-0 overflow-hidden p-0 sm:max-w-none`}
        onEscapeKeyDown={(event) => busy && event.preventDefault()}
        onInteractOutside={(event) => busy && event.preventDefault()}
      >
        {seed && (
          <Form
            key={`${seed.date}-${seed.start ?? ""}-${seed.cardId ?? ""}`}
            {...props}
            seed={seed}
            busy={busy}
            onBusyChange={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
