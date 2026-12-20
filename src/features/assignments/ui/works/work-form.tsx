import { groupsApi } from "@/features/groups/api/groups";
import { useSessionQueries } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { CabinetLink } from "../../../../shared/cabinet/ui/cabinet-link";
import { teacherRoutes } from "../../../../config/routes";
import { timezoneLabel } from "../../../../shared/dates/instant";
import { useState, type FormEvent } from "react";
import type { WorkInput, GroupChoice, BankTest } from "../../api/works";
import type { Assignment } from "../../api/assignments";
import type { TeacherCard } from "../../../students/api/students";
import { Button } from "../../../../shared/cabinet/ui/button";
import { dates, MAX_ITEMS, MAX_RECIPIENTS, sourceOf, testSourceValue } from "./model";
import { inputClass as field, labelClass } from "@/shared/cabinet/ui/field-styles";
import type { WorkContext } from "./work-context";

export type WorkChoices = {
  materials: Assignment[];
  tests: BankTest[];
  cards: TeacherCard[];
  groups: GroupChoice[];
};
export { field };
export const section = "grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5";
export const toggle = (items: string[], id: string) =>
  items.includes(id) ? items.filter((item) => item !== id) : [...items, id];

export function SourceSelect({
  choices,
  value,
  onChange,
  disabled = false,
}: {
  choices: WorkChoices;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className={labelClass}>
      Материал или тест
      <select
        className={field}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="">Выберите источник</option>
        <optgroup label="Материалы">
          {choices.materials.map((item) => (
            <option key={item.id} value={`material:${item.id}`}>
              {item.title}
            </option>
          ))}
        </optgroup>
        <optgroup label="Готовые тесты">
          {choices.tests
            .filter((item) => item.ready)
            .map((item) => (
              <option key={item.id} value={testSourceValue(item)}>
                {item.title}
              </option>
            ))}
        </optgroup>
      </select>
    </label>
  );
}

export function WorkForm({
  choices,
  zone,
  busy,
  onCreate,
  context = {},
  fixedTest = false,
}: {
  choices: WorkChoices;
  zone: string;
  busy: boolean;
  onCreate: (input: WorkInput) => Promise<boolean>;
  context?: WorkContext;
  fixedTest?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(() => {
    if (context.materialId && choices.materials.some((m) => m.id === context.materialId))
      return ["material:" + context.materialId];
    if (!context.testId || !context.testVersion) return [];
    return [testSourceValue({ id: context.testId, content_version: context.testVersion })];
  });
  const [subject, setSubject] = useState("");
  const [share, setShare] = useState(Boolean(context.materialId));
  const hasMaterials = selected.some((v) => v.startsWith("material:"));
  const onlyMaterials = hasMaterials && selected.every((v) => v.startsWith("material:"));
  const libraryOnly = onlyMaterials && share;
  const [paper, setPaper] = useState(false);
  const [source, setSource] = useState("");
  const [cards, setCards] = useState<string[]>(() => {
    const active = new Set(
      choices.cards.filter((card) => card.status === "active").map((card) => card.id),
    );
    return [
      ...new Set([
        ...(context.recipients ?? []).filter((item) => item.eligible).map((item) => item.card_id),
        ...(context.cardId ? [context.cardId] : []),
      ]),
    ].filter((id) => active.has(id));
  });
  const [groups, setGroups] = useState<string[]>(() =>
    context.groupId &&
    choices.groups.some((group) => group.id === context.groupId && !group.archived)
      ? [context.groupId]
      : [],
  );
  const members = useSessionQueries(
    groups.map((id) => ({
      key: keys.groupMembers(id),
      load: (signal) => groupsApi.members(id, signal),
    })),
  );
  const waiting = members.some((m) => m.isPending);
  const failed = members.some((m) => m.error);
  const [linkLesson, setLinkLesson] = useState(Boolean(context.lessonId));
  const [title, setTitle] = useState("");
  const [opens, setOpens] = useState("");
  const [due, setDue] = useState("");
  const [allowLate, setAllowLate] = useState(true);
  const [error, setError] = useState("");
  const activeCards = choices.cards.filter((card) => card.status === "active");
  const activeGroups = choices.groups.filter((group) => !group.archived);
  const recipients = new Set([
    ...cards,
    ...members.flatMap((result) => result.data?.map((member) => member.card_id) ?? []),
  ]);
  const selectedCards = activeCards.filter((card) => recipients.has(card.id));
  const label = (value: string) =>
    [...choices.materials, ...choices.tests].find((item) => item.id === value.split(":")[1])
      ?.title ?? value;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || failed || waiting) return;
    setError("");
    try {
      if (!selected.length || !selectedCards.length)
        throw new Error("Добавьте содержимое и получателей.");
      const saved = await onCreate({
        items: selected.map((value) => {
          const entry = sourceOf(value);
          return "test_id" in entry ? { ...entry, paper } : entry;
        }),
        card_ids: cards,
        group_ids: groups,
        title:
          title.trim() ||
          (selected.length === 1 && selected[0]
            ? label(selected[0]).slice(0, 120)
            : libraryOnly
              ? "Материалы"
              : null),
        ...dates(opens, libraryOnly ? "" : due, zone),
        ...(hasMaterials && subject.trim() ? { subject: subject.trim() } : {}),
        ...(libraryOnly ? { library_only: true } : {}),
        allow_late: allowLate,
        ...(context.lessonId && linkLesson
          ? {
              lesson_id: context.lessonId,
              include_lesson_participants: true,
              exclude_card_ids: (context.recipients ?? [])
                .filter((item) => !cards.includes(item.card_id))
                .map((item) => item.card_id),
            }
          : {}),
      });
      if (saved) {
        setSelected([]);
        setShare(false);
        setSubject("");
        setPaper(false);
        setSource("");
        setCards([]);
        setGroups([]);
        setTitle("");
        setOpens("");
        setDue("");
        setAllowLate(true);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте поля.");
    }
  };
  return (
    <form
      className={fixedTest ? "grid min-w-0 gap-4" : section}
      onSubmit={(event) => void submit(event)}
      aria-label="Назначить работу"
    >
      {!fixedTest && (
        <h2 className="text-xl font-bold">
          {libraryOnly ? "Отправить материалы" : "Назначить работу"}
        </h2>
      )}
      <fieldset
        disabled={busy}
        className="m-0 grid min-w-0 gap-4 border-0 p-0 [overflow-wrap:anywhere]"
      >
        {context.lessonId && (
          <div className="grid gap-2 rounded-xl border bg-secondary/40 p-3">
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={linkLesson}
                onChange={(event) => setLinkLesson(event.target.checked)}
              />
              Связать работу с занятием
            </label>
            <p className="text-sm text-muted-foreground">
              Участники занятия уже выбраны. Снимите отметки у тех, кому работа не нужна.
            </p>
            {context.recipients
              ?.filter((item) => !item.eligible)
              .map((item) => (
                <p key={item.card_id} className="text-sm text-muted-foreground">
                  {item.name} — новые назначения недоступны.
                </p>
              ))}
          </div>
        )}
        {!fixedTest && (
          <>
            {" "}
            <label className={labelClass}>
              Название (необязательно)
              <input
                className={field}
                value={title}
                maxLength={120}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Учебная работа"
              />
            </label>
            <div className="grid gap-2">
              <SourceSelect choices={choices} value={source} onChange={setSource} />
              {!choices.materials.length && !choices.tests.some((item) => item.ready) && (
                <p className="text-sm text-muted-foreground">
                  Сначала создайте материал или подготовьте тест к выдаче.
                </p>
              )}
              <div>
                <Button
                  type="button"
                  disabled={!source || selected.includes(source) || selected.length >= MAX_ITEMS}
                  onClick={() => {
                    setSelected([...selected, source]);
                    setSource("");
                  }}
                >
                  Добавить в работу
                </Button>
              </div>
              <ol className="m-0 grid list-none gap-2 p-0">
                {selected.map((item) => (
                  <li key={item} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{label(item)}</span>
                    <Button
                      type="button"
                      aria-label={`Убрать ${label(item)}`}
                      onClick={() => setSelected(selected.filter((value) => value !== item))}
                    >
                      Убрать
                    </Button>
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
        {hasMaterials && (
          <div className="grid gap-3 rounded-xl bg-secondary/40 p-3">
            <label className={labelClass}>
              Предмет для папки
              <input
                className={field}
                maxLength={120}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder={
                  context.lessonId && linkLesson ? "Из занятия" : "Например, Русский язык"
                }
              />
            </label>
            {onlyMaterials && (
              <label className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(event) => setShare(event.target.checked)}
                />
                Только в «Материалы», без задания и сдачи
              </label>
            )}
            <p className="text-sm text-muted-foreground">
              {libraryOnly
                ? "Ученик увидит материалы в своей библиотеке."
                : "Материалы появятся и в задании, и в библиотеке ученика."}
              {!subject.trim() &&
                (!context.lessonId || !linkLesson) &&
                " Без предмета они попадут в папку «Общее»."}
            </p>
          </div>
        )}
        {selected.some((value) => value.startsWith("test:")) && (
          <label className="grid gap-2 text-sm font-bold">
            Формат сдачи
            <select
              className={field}
              value={paper ? "paper" : "online"}
              onChange={(e) => setPaper(e.target.value === "paper")}
            >
              <option value="online">Онлайн</option>
              <option value="paper">На бумаге, с загрузкой фото</option>
            </select>
            {paper && (
              <span className="font-normal">
                Порядок как в конструкторе. Для сдачи действует срок работы, без таймера теста.
              </span>
            )}
          </label>
        )}
        <fieldset className="m-0 grid min-w-0 max-h-52 overflow-y-auto gap-2 rounded-xl border p-3">
          <legend className="font-bold">Ученики</legend>
          {!activeCards.length && (
            <CabinetLink
              className="text-sm font-bold text-primary underline"
              href={teacherRoutes.students}
            >
              Перейти к добавлению ученика
            </CabinetLink>
          )}
          {activeCards.map((card) => (
            <label className="flex min-h-9 items-center gap-2" key={card.id}>
              <input
                type="checkbox"
                checked={cards.includes(card.id)}
                disabled={!cards.includes(card.id) && cards.length >= MAX_RECIPIENTS}
                onChange={() => setCards(toggle(cards, card.id))}
              />
              {card.name}
            </label>
          ))}
        </fieldset>
        {activeGroups.length > 0 && (
          <fieldset className="m-0 grid min-w-0 max-h-52 overflow-y-auto gap-2 rounded-xl border p-3">
            <legend className="font-bold">Группы</legend>
            {activeGroups.map((group) => (
              <label className="flex min-h-9 items-center gap-2" key={group.id}>
                <input
                  type="checkbox"
                  checked={groups.includes(group.id)}
                  disabled={!groups.includes(group.id) && groups.length >= MAX_RECIPIENTS}
                  onChange={() => setGroups(toggle(groups, group.id))}
                />
                {group.name}
              </label>
            ))}
          </fieldset>
        )}
        {groups.length > 0 &&
          (failed ? (
            <div role="alert">
              Не удалось загрузить состав группы.{" "}
              <Button
                type="button"
                onClick={() =>
                  members.forEach((m) => {
                    if (m.error) void m.refetch();
                  })
                }
              >
                Повторить
              </Button>
            </div>
          ) : waiting ? (
            <p role="status">Загружаем состав группы…</p>
          ) : (
            <p className="m-0 text-sm">
              {selectedCards.length
                ? (libraryOnly ? "Получат материалы (" : "Получат работу (") +
                  selectedCards.length +
                  "), " +
                  selectedCards.map((c) => c.name).join(", ")
                : "В выбранных группах нет активных учеников."}
            </p>
          ))}
        <p className="text-sm text-muted-foreground">Часовой пояс: {timezoneLabel(zone)}.</p>
        {!fixedTest && (
          <label className={labelClass}>
            Открытие (пусто — сразу)
            <input
              type="datetime-local"
              className={field}
              value={opens}
              onChange={(event) => setOpens(event.target.value)}
            />
          </label>
        )}
        {!libraryOnly && (
          <>
            <label className={labelClass}>
              Срок сдачи (необязательно)
              <input
                type="datetime-local"
                className={field}
                value={due}
                onChange={(event) => setDue(event.target.value)}
              />
            </label>
            {(!fixedTest || due) && (
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={allowLate}
                  onChange={(event) => setAllowLate(event.target.checked)}
                />
                Разрешить позднюю сдачу
              </label>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {(!selected.length || (!cards.length && !groups.length)) && (
          <p className="text-sm text-muted-foreground">
            {!selected.length
              ? "Добавьте в работу материал или тест."
              : "Выберите ученика или группу."}
          </p>
        )}
        <div>
          <Button
            type="submit"
            variant="primary"
            loading={busy}
            disabled={!selected.length || !selectedCards.length || waiting || failed}
          >
            {libraryOnly ? "Отправить материалы" : "Назначить"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
