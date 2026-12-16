import { addDays } from "../../../../shared/dates/dates";
import { useState, type ReactNode } from "react";
import { CabinetDetails } from "../../../../shared/cabinet/cabinet-details";
import { LessonParticipant, type ParticipantDraft } from "./lesson-participant";
import { RecurrenceFields } from "./recurrence-fields";
import { recurrenceInput, type RecurrenceDraft } from "../../model/recurrence-draft";
import { lessonsApi, lessonWarning, type LiveLesson } from "../../api/lessons";
import { groupsApi, rubPrice } from "../../../groups/api/groups";
import { teachingSettingsApi } from "../../../identity/settings/api/teaching-settings";
import { useSessionQuery } from "../../../../shared/api/query";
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
import { nowIn, zonedToUtc } from "../../../../shared/dates/zoned";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import { Input } from "@/shared/ui/kit/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/kit/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/kit/sheet";

const text = cabinet.teacher.schedule.live.create;
const DEFAULT_DURATION = 60;
const DEFAULT_COUNT = 8;
const DEFAULT_START = "16:00";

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
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-bold text-muted-foreground">
        {label}
        {hint && <span className="font-semibold"> · {hint}</span>}
      </span>
      {children}
      {error && <span className="text-sm font-semibold text-[var(--color-error)]">{error}</span>}
    </label>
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
  const [profileId, setProfileId] = useState("");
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
  const [confirmation, setConfirmation] = useState(false);
  const settings = useSessionQuery(keys.teachingSettings, teachingSettingsApi.get);
  const groupQuery = useSessionQuery(keys.groupList, groupsApi.list);
  const cardId = draftInput.cardId ?? "";
  const profileQuery = useSessionQuery(
    keys.cardProfiles(cardId),
    (signal) => profilesApi.list(cardId, signal),
    !!cardId && !groupId,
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
  const lookupFailure = settings.error ?? groupQuery.error ?? profileQuery.error;
  const lookupError = lookupFailure ? describeError(lookupFailure) : "";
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
  const selectedProfile = profiles.find((profile) => profile.id === profileId);
  const inheritedPrice = selectedProfile?.price.amount ?? defaultPrice;
  const explicitPrice = rubPrice(price);
  const primaryPriceValid = Boolean(
    groupId || (price.trim() ? explicitPrice : inheritedPrice !== null),
  );
  const extraParticipants = Object.entries(additional).filter(([id]) => id !== draft.cardId);
  const additionalPrice = (value: ParticipantDraft) =>
    rubPrice(value.price.trim() ? value.price : (defaultPrice ?? ""));
  const additionalPriceValid =
    Boolean(groupId) || extraParticipants.every(([, value]) => additionalPrice(value) !== null);
  const priceValid = primaryPriceValid && additionalPriceValid;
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
    if (errors.length > 0 || busy || !priceValid || createdSeries) return;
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
    const primaryParticipant = {
      cardId: draft.cardId ?? "",
      ...(explicitPrice ? { price: explicitPrice.amount } : {}),
      ...(selectedProfile ? { profileId: selectedProfile.id } : {}),
    };
    const recipients = groupId
      ? { groupId }
      : extraParticipants.length
        ? {
            participants: [
              {
                ...primaryParticipant,
                price: explicitPrice?.amount ?? inheritedPrice ?? undefined,
              },
              ...extraParticipants.map(([cardId, value]) => ({
                cardId,
                ...(value.profileId ? { profileId: value.profileId } : {}),
                price: additionalPrice(value)!.amount,
              })),
            ],
          }
        : {
            ...(explicitPrice ? { price: explicitPrice.amount } : {}),
            ...(selectedProfile ? { profileId: selectedProfile.id } : {}),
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
      setFailure(describeError(error));
    } finally {
      onBusyChange(false);
    }
  };
  const [createdSeries, setCreatedSeries] = useState<LiveLesson[] | null>(null);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <SheetHeader className="pr-12">
        <SheetTitle className="m-0 font-[family-name:var(--font-display)] text-xl font-black">
          {text.title}
        </SheetTitle>
        <SheetDescription className="m-0">{text.description}</SheetDescription>
      </SheetHeader>

      <fieldset
        disabled={busy || Boolean(createdSeries)}
        className="m-0 grid min-w-0 gap-4 overflow-y-auto border-0 p-4"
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
        {!groupId &&
          (linked.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed p-4 text-sm font-semibold text-muted-foreground">
              {text.noStudents}
            </p>
          ) : (
            <Field label={text.student} error={errorOf("student")}>
              <Select
                value={draft.cardId ?? ""}
                onValueChange={(cardId) => {
                  setProfileId("");
                  update({ cardId });
                }}
              >
                <SelectTrigger
                  aria-label={text.student}
                  aria-invalid={Boolean(errorOf("student"))}
                  className="w-full"
                >
                  <SelectValue placeholder={text.chooseStudent} />
                </SelectTrigger>
                <SelectContent>
                  {linked.map((card) => (
                    <SelectItem key={card.id} value={card.id}>
                      {card.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ))}
        {!groupId && profiles.length > 0 && (
          <Field label="Учебный профиль">
            <select
              className="w-full rounded-xl border bg-card p-2 text-sm"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
            >
              <option value="">Без профиля</option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.subject ?? "Профиль"} · {profile.price.amount} ₽
                </option>
              ))}
            </select>
          </Field>
        )}
        {!groupId && (
          <Field
            label="Стоимость урока, ₽"
            hint={
              inheritedPrice !== null
                ? `По умолчанию ${inheritedPrice} ₽`
                : "Укажите стоимость, 0 — бесплатный урок"
            }
            error={tried && !primaryPriceValid ? "Укажите сумму в рублях" : undefined}
          >
            <Input
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder={inheritedPrice ?? "0.00"}
            />
          </Field>
        )}
        {!groupId && linked.some((card) => card.id !== draft.cardId) && (
          <CabinetDetails title="Подробнее: дополнительные участники">
            <p className="m-0 text-sm text-muted-foreground">
              Добавьте учеников в это занятие без создания постоянной группы. Стоимость и профиль
              можно выбрать для каждого.
            </p>
            {linked
              .filter((card) => card.id !== draft.cardId)
              .map((card) => (
                <div key={card.id}>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input
                      type="checkbox"
                      checked={!!additional[card.id]}
                      onChange={(event) =>
                        setAdditional((current) => {
                          const next = { ...current };
                          if (event.target.checked) next[card.id] = { price: "", profileId: "" };
                          else delete next[card.id];
                          return next;
                        })
                      }
                    />
                    {card.name}
                  </label>
                  {additional[card.id] && (
                    <LessonParticipant
                      cardId={card.id}
                      name={card.name}
                      value={additional[card.id]!}
                      defaultPrice={defaultPrice}
                      onChange={(value) =>
                        setAdditional((current) => ({ ...current, [card.id]: value }))
                      }
                    />
                  )}
                </div>
              ))}
            {tried && !additionalPriceValid && (
              <p role="alert" className="text-sm text-destructive">
                Укажите стоимость для каждого участника.
              </p>
            )}
          </CabinetDetails>
        )}
        {lookupError && (
          <p role="alert" className="text-sm text-destructive">
            Не удалось загрузить часть настроек: {lookupError}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={confirmation}
            onChange={(event) => setConfirmation(event.target.checked)}
          />
          Запросить подтверждение участия
        </label>

        <Field label={text.topic} hint="необязательно">
          <Input
            value={draft.title}
            maxLength={TITLE_MAX}
            placeholder={text.topicPlaceholder}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={text.date} error={errorOf("date") ?? errorOf("past") ?? errorOf("future")}>
            <Input
              type="date"
              value={draft.date}
              min={draft.recorded ? undefined : today}
              max={draft.recorded ? today : undefined}
              aria-invalid={Boolean(errorOf("past") ?? errorOf("future"))}
              onChange={(event) => update({ date: event.target.value })}
            />
          </Field>
          <Field label={text.time}>
            <Input
              type="time"
              step={TIME_STEP_MIN * 60}
              value={draft.start}
              onChange={(event) => update({ start: event.target.value })}
            />
          </Field>
        </div>

        <Field label={text.duration} error={errorOf("duration")}>
          <Input
            type="number"
            inputMode="numeric"
            min={MIN_LIVE_DURATION}
            max={MAX_LIVE_DURATION}
            step={1}
            value={draft.durationMin || ""}
            aria-invalid={Boolean(errorOf("duration"))}
            onChange={(event) => {
              setDurationTouched(true);
              update({ durationMin: Number(event.target.value) });
            }}
          />
        </Field>
        <CabinetDetails title="Подробнее: часовой пояс и перевод часов">
          <p className="m-0 text-sm">Часовой пояс планирования: {timeZone}</p>
          <label className="grid gap-1 text-sm font-bold">
            Если время повторяется при переводе часов
            <select
              className="w-full rounded-xl border bg-card p-2 text-sm"
              value={ambiguousTime}
              onChange={(event) => setAmbiguousTime(event.target.value as typeof ambiguousTime)}
            >
              <option value="">Потребовать уточнение</option>
              <option value="earlier">Первое вхождение</option>
              <option value="later">Второе вхождение</option>
            </select>
          </label>
        </CabinetDetails>

        {!draft.recorded && (
          <label className="flex items-center gap-2.5 text-sm font-bold">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-blue)]"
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
                <Input
                  type="number"
                  inputMode="numeric"
                  min={MIN_SERIES_COUNT}
                  max={MAX_SERIES_COUNT}
                  value={draft.count || ""}
                  aria-invalid={Boolean(errorOf("count"))}
                  onChange={(event) => update({ count: Number(event.target.value) })}
                />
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

        {failure && (
          <p className="m-0 text-sm font-semibold text-destructive" role="alert">
            {failure}
          </p>
        )}
      </fieldset>

      <SheetFooter className="mt-auto grid grid-cols-2 gap-2">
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
            variant="primary"
            disabled={busy || (!groupId && linked.length === 0)}
          >
            {draft.repeat
              ? recurrence.end === "count"
                ? text.submitSeries(draft.count)
                : "Создать серию"
              : text.submit}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

/** Новый урок рабочей сборки: разовый или серия раз в неделю (docs/api/lessons.md). */
export function NewLessonSheet(props: Props) {
  const { seed, onClose } = props;
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={seed !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent
        className="gap-0"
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
      </SheetContent>
    </Sheet>
  );
}
