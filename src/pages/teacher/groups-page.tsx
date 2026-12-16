import { rubPrice } from "../../shared/money/rubles";
import { GroupLessons } from "../../features/groups/ui/group-lessons";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { useSession } from "../../shared/cabinet/session/session-context";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { workContextHref } from "../../features/assignments/ui/works/work-context";
import { Archive, ArchiveRestore, Plus, Trash2, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { groupsApi, type Group, type GroupMember } from "../../features/groups/api/groups";
import { studentsApi, type TeacherCard } from "../../features/students/api/students";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { Button } from "../../shared/cabinet/ui/button";

const field = "grid gap-1 text-sm font-bold";
const panel = "grid gap-4 rounded-2xl border bg-card p-4 sm:p-5";
const inputClass = "w-full rounded-xl border border-input bg-card px-3 py-2 text-sm";
const money = (amount: string) => `${amount.replace(".", ",")} ₽`;

function MemberPriceEditor({
  member,
  busy,
  onSave,
  onRemove,
}: {
  member: GroupMember;
  busy: boolean;
  onSave: (amount: string) => Promise<void>;
  onRemove: () => void;
}) {
  const [amount, setAmount] = useState(member.price.amount);
  const price = rubPrice(amount);
  return (
    <div className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
      <span className="break-words text-sm font-bold">{member.name}</span>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (price) void onSave(price.amount);
        }}
      >
        <label className={field}>
          Цена за занятие, ₽
          <input
            className={inputClass + " w-36"}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={busy}
          />
        </label>
        <Button
          size="sm"
          type="submit"
          disabled={busy || !price || price.amount === member.price.amount}
        >
          Сохранить
        </Button>
        <Button
          size="sm"
          type="button"
          icon={Trash2}
          disabled={busy}
          onClick={onRemove}
          aria-label={`Исключить ${member.name}`}
        />
        {!price && (
          <p className="m-0 w-full text-xs text-destructive">
            Введите неотрицательную сумму с точностью до копейки.
          </p>
        )}
      </form>
    </div>
  );
}

function GroupEditor({
  initial,
  cards,
  onDeleted,
  onClose,
}: {
  initial: Group;
  cards: TeacherCard[];
  onDeleted: () => void;
  onClose: () => void;
}) {
  const cache = useSessionCache();
  const { timezone } = useSession();
  const groupQuery = useSessionQuery(keys.group(initial.id), (signal) =>
    groupsApi.get(initial.id, signal),
  );
  const membersQuery = useSessionQuery(keys.groupMembers(initial.id), (signal) =>
    groupsApi.members(initial.id, signal),
  );
  const group = groupQuery.data ?? initial;
  const members = membersQuery.data ?? [];
  const loading = groupQuery.isPending || membersQuery.isPending;
  const [name, setName] = useState(initial.name);
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState<string | null>(null);
  const [cardId, setCardId] = useState("");
  const [amount, setAmount] = useState("0");
  const queryError = groupQuery.error ?? membersQuery.error;
  const error = commandError ?? (queryError ? describeError(queryError) : null);
  const load = async () => {
    setError(null);
    await cache.invalidate(keys.group(initial.id));
  };
  const refreshGroup = () => cache.invalidate(keys.groups, keys.schedule, keys.works, keys.learner);
  const apply = async (value: Group) => {
    await cache.set(keys.group(value.id), value);
    await refreshGroup();
  };
  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const available = cards.filter(
    (card) => card.status === "active" && !members.some((member) => member.card_id === card.id),
  );
  const price = rubPrice(amount);
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!price || !available.some((card) => card.id === cardId)) return;
    void run(async () => {
      await groupsApi.addMember(group.id, cardId, price);
      setCardId("");
      setAmount("0");
      await refreshGroup();
    });
  };
  return (
    <section className={panel} aria-label="Редактор группы">
      <CabinetDetails title="Подробнее: занятия группы">
        <GroupLessons id={initial.id} timezone={timezone} cards={cards} />
      </CabinetDetails>
      {!group.archived && (
        <CabinetLink
          className="font-bold text-primary underline"
          href={workContextHref({ groupId: group.id })}
        >
          Назначить работу группе
        </CabinetLink>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-xl font-extrabold">{group.name}</h2>
        <Button disabled={busy} onClick={onClose}>
          Закрыть
        </Button>
      </div>
      {group.archived ? (
        <p className="text-sm text-muted-foreground">
          Группа в архиве. Восстановите её, чтобы изменить состав или условия.
        </p>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () =>
              apply(
                await groupsApi.update(group.id, {
                  name: name.trim(),
                  notes: notes.trim() || null,
                }),
              ),
            );
          }}
        >
          <label className={field}>
            Название
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              required
              disabled={busy}
            />
          </label>
          <label className={field}>
            Личная заметка
            <textarea
              className={inputClass}
              rows={3}
              maxLength={4000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={busy}
            />
          </label>
          <div>
            <Button
              type="submit"
              variant="primary"
              disabled={
                busy ||
                !name.trim() ||
                (name.trim() === group.name && (notes.trim() || null) === group.notes)
              }
            >
              Сохранить группу
            </Button>
          </div>
        </form>
      )}
      <div className="grid gap-3 border-t pt-4">
        <h3 className="m-0 text-lg font-bold">Участники</h3>
        <p className="m-0 text-sm font-bold">
          Общая стоимость занятия: {money(group.total_price.amount)}
        </p>
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Загружаем состав…
          </p>
        ) : members.length === 0 ? (
          <p className="text-sm text-muted-foreground">Пока нет участников.</p>
        ) : (
          members.map((member) =>
            group.archived ? (
              <div
                key={member.card_id}
                className="flex flex-wrap justify-between gap-2 rounded-xl border p-3 text-sm"
              >
                <span>{member.name}</span>
                <span>{money(member.price.amount)}</span>
              </div>
            ) : (
              <MemberPriceEditor
                key={`${member.card_id}:${member.price.amount}`}
                member={member}
                busy={busy}
                onSave={(value) =>
                  run(async () => {
                    await groupsApi.updateMember(group.id, member.card_id, {
                      amount: value,
                      currency: "RUB",
                    });
                    await refreshGroup();
                  })
                }
                onRemove={() => {
                  if (window.confirm(`Исключить «${member.name}» из группы?`))
                    void run(async () => {
                      await groupsApi.removeMember(group.id, member.card_id);
                      await refreshGroup();
                    });
                }}
              />
            ),
          )
        )}
        {!group.archived && !loading && (
          <form
            className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
            onSubmit={add}
          >
            <label className={field}>
              Ученик
              <select
                aria-label="Ученик"
                className={inputClass}
                value={cardId}
                onChange={(e) => setCardId(e.target.value)}
                disabled={busy || !available.length}
              >
                <option value="">Выберите карточку</option>
                {available.map((card) => (
                  <option value={card.id} key={card.id}>
                    {card.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={field}>
              Цена за занятие, ₽
              <input
                className={inputClass}
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={busy}
              />
            </label>
            <Button type="submit" icon={Plus} disabled={busy || !price || !cardId}>
              Добавить
            </Button>
            {!available.length && (
              <p className="m-0 text-xs text-muted-foreground sm:col-span-3">
                Нет свободных действующих карточек.
              </p>
            )}
            {!price && (
              <p className="m-0 text-xs text-destructive sm:col-span-3">
                Укажите сумму с точностью до копейки.
              </p>
            )}
          </form>
        )}
      </div>
      {error && (
        <div className="grid gap-2">
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <div>
            <Button disabled={busy || loading} onClick={() => void load()}>
              Обновить данные
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button
          icon={group.archived ? ArchiveRestore : Archive}
          disabled={busy || loading}
          onClick={() =>
            void run(async () => {
              if (!group.archived && !window.confirm("Архивировать группу? Состав сохранится."))
                return;
              await apply(
                await (group.archived ? groupsApi.restore(group.id) : groupsApi.archive(group.id)),
              );
            })
          }
        >
          {group.archived ? "Восстановить" : "В архив"}
        </Button>
        <Button
          icon={Trash2}
          disabled={busy || loading}
          onClick={() => {
            if (
              window.confirm("Удалить группу окончательно? Карточки учеников и аккаунты останутся.")
            )
              void run(async () => {
                await groupsApi.remove(group.id);
                onDeleted();
                await refreshGroup();
              });
          }}
        >
          Удалить группу
        </Button>
      </div>
    </section>
  );
}

export function GroupsPage() {
  const cache = useSessionCache();
  const groupsQuery = useSessionQuery(keys.groupList, groupsApi.list);
  const cardsQuery = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const groups = groupsQuery.data ?? [];
  const cards = cardsQuery.data ?? [];
  const loading = groupsQuery.isPending || cardsQuery.isPending;
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Group | null>(null);
  const queryError = groupsQuery.error ?? cardsQuery.error;
  const error = commandError ?? (queryError ? describeError(queryError) : null);
  const refresh = async () => {
    setError(null);
    await cache.invalidate(keys.groups, keys.teacherCards);
  };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const group = await groupsApi.create({ name: name.trim(), notes: null });
      await cache.invalidate(keys.groups);
      setEditing(group);
      setCreating(false);
      setName("");
      setArchived(false);
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const visible = groups.filter(
    (group) =>
      group.archived === archived &&
      group.name.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru")),
  );
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 p-4 pb-24 sm:p-7" aria-label="Группы">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 font-[family-name:var(--font-display)] text-3xl font-black">Группы</h1>
          <p className="text-sm text-muted-foreground">
            Состав и индивидуальные цены групповых занятий.
          </p>
        </div>
        {!editing && !creating && (
          <Button
            icon={Plus}
            variant="primary"
            disabled={loading}
            onClick={() => setCreating(true)}
          >
            Новая группа
          </Button>
        )}
      </div>
      {creating && (
        <form className={panel} onSubmit={(event) => void create(event)}>
          <h2 className="m-0 text-lg font-bold">Новая группа</h2>
          <label className={field}>
            Название
            <input
              className={inputClass}
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
              Создать
            </Button>
            <Button type="button" disabled={busy} onClick={() => setCreating(false)}>
              Отмена
            </Button>
          </div>
        </form>
      )}
      {editing ? (
        <GroupEditor
          key={editing.id}
          initial={editing}
          cards={cards}
          onClose={() => {
            setEditing(null);
            void refresh();
          }}
          onDeleted={() => {
            setEditing(null);
          }}
        />
      ) : (
        !creating && (
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                aria-pressed={!archived}
                variant={!archived ? "primary" : "default"}
                onClick={() => setArchived(false)}
              >
                Активные
              </Button>
              <Button
                aria-pressed={archived}
                variant={archived ? "primary" : "default"}
                onClick={() => setArchived(true)}
              >
                Архив
              </Button>
              <input
                type="search"
                aria-label="Поиск групп"
                className={inputClass + " max-w-72"}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию"
              />
            </div>
            {loading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Загружаем группы…
              </p>
            ) : visible.length === 0 && !error ? (
              <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
                <Users className="mx-auto mb-3 text-primary" />
                <p className="text-sm text-muted-foreground">
                  {query ? "Ничего не найдено" : archived ? "Архив пуст" : "Пока нет групп"}
                </p>
              </div>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                {visible.map((group) => (
                  <li className={panel} key={group.id}>
                    <h2 className="m-0 break-words text-lg font-bold">{group.name}</h2>
                    {group.notes && (
                      <p className="m-0 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {group.notes}
                      </p>
                    )}
                    <p className="m-0 text-sm">За занятие: {money(group.total_price.amount)}</p>
                    <div>
                      <Button onClick={() => setEditing(group)}>Открыть группу</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      )}
      {error && (
        <div className={panel}>
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <div>
            <Button disabled={loading || busy} onClick={() => void refresh()}>
              Повторить загрузку
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
