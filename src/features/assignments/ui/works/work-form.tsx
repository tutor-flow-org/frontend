import { useState, type FormEvent } from "react";
import type { WorkInput, GroupChoice, BankTest } from "../../api/works";
import type { Assignment } from "../../api/assignments";
import type { TeacherCard } from "../../../students/api/students";
import { Button } from "../../../../shared/cabinet/ui/button";
import { dates, MAX_ITEMS, MAX_RECIPIENTS, sourceOf, testSourceValue } from "./model";
import type { WorkContext } from "./work-context";

export type WorkChoices = {
  materials: Assignment[];
  tests: BankTest[];
  cards: TeacherCard[];
  groups: GroupChoice[];
};
export const field = "w-full rounded-xl border border-input bg-card px-3 py-2 text-sm";
export const section = "grid gap-3 rounded-2xl border bg-card p-4";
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
    <select
      aria-label="Материал или тест"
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
  );
}

export function WorkForm({
  choices,
  zone,
  busy,
  onCreate,
  context = {},
}: {
  choices: WorkChoices;
  zone: string;
  busy: boolean;
  onCreate: (input: WorkInput) => Promise<boolean>;
  context?: WorkContext;
}) {
  const [selected, setSelected] = useState<string[]>(() => {
    if (!context.testId || !context.testVersion) return [];
    return [testSourceValue({ id: context.testId, content_version: context.testVersion })];
  });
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
  const [linkLesson, setLinkLesson] = useState(Boolean(context.lessonId));
  const [title, setTitle] = useState("");
  const [opens, setOpens] = useState("");
  const [due, setDue] = useState("");
  const [allowLate, setAllowLate] = useState(true);
  const [error, setError] = useState("");
  const label = (value: string) =>
    [...choices.materials, ...choices.tests].find((item) => item.id === value.split(":")[1])
      ?.title ?? value;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      if (!selected.length || (!cards.length && !groups.length))
        throw new Error("Добавьте содержимое и получателей.");
      const saved = await onCreate({
        items: selected.map(sourceOf),
        card_ids: cards,
        group_ids: groups,
        title: title.trim() || null,
        ...dates(opens, due, zone),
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
      className={section}
      onSubmit={(event) => void submit(event)}
      aria-label="Назначить работу"
    >
      <h2 className="text-xl font-bold">Назначить работу</h2>
      <fieldset disabled={busy} className="grid gap-3">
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
        <label className="grid gap-1">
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
          <ol className="grid gap-2">
            {selected.map((item) => (
              <li key={item} className="flex flex-wrap items-center justify-between gap-2">
                <span>{label(item)}</span>
                <Button
                  type="button"
                  onClick={() => setSelected(selected.filter((value) => value !== item))}
                >
                  Убрать {label(item)}
                </Button>
              </li>
            ))}
          </ol>
        </div>
        <fieldset className="grid gap-2">
          <legend className="font-bold">Ученики</legend>
          {choices.cards
            .filter((card) => card.status === "active")
            .map((card) => (
              <label className="flex gap-2" key={card.id}>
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
        <fieldset className="grid gap-2">
          <legend className="font-bold">Группы</legend>
          {choices.groups
            .filter((group) => !group.archived)
            .map((group) => (
              <label className="flex gap-2" key={group.id}>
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
        <p className="text-sm text-muted-foreground">
          Получатели из пересекающихся групп не дублируются. Часовой пояс: {zone}.
        </p>
        <label className="grid gap-1">
          Открытие (пусто — сразу)
          <input
            type="datetime-local"
            className={field}
            value={opens}
            onChange={(event) => setOpens(event.target.value)}
          />
        </label>
        <label className="grid gap-1">
          Срок сдачи (необязательно)
          <input
            type="datetime-local"
            className={field}
            value={due}
            onChange={(event) => setDue(event.target.value)}
          />
        </label>
        <label className="flex gap-2">
          <input
            type="checkbox"
            checked={allowLate}
            onChange={(event) => setAllowLate(event.target.checked)}
          />
          Разрешить позднюю сдачу
        </label>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div>
          <Button
            type="submit"
            variant="primary"
            disabled={busy || !selected.length || (!cards.length && !groups.length)}
          >
            Назначить
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
