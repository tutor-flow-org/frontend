import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { workContextHref } from "./works/work-context";
import { TITLE_LIMIT, DESCRIPTION_LIMIT } from "./limits";
import { FormError } from "@/shared/cabinet/ui/form-error";
import { RichText } from "./rich-text";
import { CabinetDetails } from "@/shared/cabinet/cabinet-details";
import { CollectionRow } from "./collection-row";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import {
  BookOpen,
  Download,
  FolderPlus,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  assignmentsApi,
  type Assignment,
  type AssignmentInput,
  type Collection,
} from "../api/assignments";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeError } from "@/shared/api/client";
import { Button } from "@/shared/cabinet/ui/button";

const blank = (): AssignmentInput => ({
  title: null,
  description: null,
  text: "",
  links: [],
  tags: [],
  collection_ids: [],
  file_ids: [],
});
function MaterialEditor({
  current,
  collections,
  busy,
  error,
  onCancel,
  onSave,
}: {
  current: Assignment | null;
  collections: Collection[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (
    input: AssignmentInput,
    files: File[],
    onUploaded: (file: File, id: string) => void,
  ) => Promise<void>;
}) {
  const [draft, setDraft] = useState<AssignmentInput>(() =>
    current
      ? {
          title: current.title,
          description: current.description,
          text: current.text,
          links: current.links,
          tags: current.tags,
          collection_ids: current.collection_ids,
          file_ids: current.files.map((file) => file.id),
        }
      : blank(),
  );
  const [linkText, setLinkText] = useState(draft.links.join("\n"));
  const [tagsText, setTagsText] = useState(draft.tags.join(", "));
  const [preview, setPreview] = useState<string | null>(null);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<{ id: string; filename: string }[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const attachedFiles = [...(current?.files ?? []), ...uploadedFiles];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    void onSave(
      {
        ...draft,
        title: draft.title?.trim() || null,
        description: draft.description?.trim() || null,
        text: draft.text.trim(),
        links: linkText
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
        tags: [
          ...new Set(
            tagsText
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        ],
      },
      newFiles,
      (file, id) => {
        if (fileInput.current) fileInput.current.value = "";
        setUploadedFiles((current) => [...current, { id, filename: file.name }]);
        setDraft((current) => ({ ...current, file_ids: [...current.file_ids, id] }));
        setNewFiles((current) => current.filter((value) => value !== file));
      },
    );
  };
  const hasContent = Boolean(
    draft.text.trim() || linkText.trim() || draft.file_ids.length || newFiles.length,
  );
  return (
    <form
      onSubmit={submit}
      className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm"
      aria-label={current ? "Изменить учебный материал" : "Новый учебный материал"}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-extrabold">
          {current ? "Редактировать материал" : "Новый материал"}
        </h2>
        <Button type="button" disabled={busy} onClick={onCancel}>
          Закрыть
        </Button>
      </div>
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-4 border-0 p-0">
        <p className="m-0 text-sm text-muted-foreground">
          Добавьте условие, ссылку или файл. Название и классификация необязательны.
        </p>
        <label className={labelClass}>
          Название <span className="font-normal text-muted-foreground">(необязательно)</span>
          <input
            className={inputClass}
            maxLength={TITLE_LIMIT}
            value={draft.title ?? ""}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Например, Уравнения с одной переменной"
          />
        </label>
        <label className={labelClass}>
          Условие задания
          <textarea
            className={inputClass}
            rows={6}
            maxLength={100000}
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            placeholder="Запишите условие или описание материала"
          />
        </label>
        <div className="grid min-w-0 gap-3">
          <p className="m-0 text-xs text-muted-foreground">
            Форматирование: **жирный текст**, список с «-», формула $x^2$. Для отдельной строки
            формулы используйте $$…$$.
          </p>
          <Button type="button" onClick={() => setPreview(draft.text)}>
            Предпросмотр условия
          </Button>
          {preview !== null && (
            <section
              aria-label="Предпросмотр условия"
              className="grid min-w-0 gap-3 rounded-xl border p-3"
            >
              <RichText value={preview} />
              <Button type="button" onClick={() => setPreview(null)}>
                Скрыть предпросмотр
              </Button>
            </section>
          )}
        </div>
        <label className={labelClass}>
          Краткое описание{" "}
          <span className="font-normal text-muted-foreground">(необязательно)</span>
          <textarea
            className={inputClass}
            rows={2}
            maxLength={DESCRIPTION_LIMIT}
            value={draft.description ?? ""}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Ссылки <span className="font-normal text-muted-foreground">(по одной на строку)</span>
          <textarea
            className={inputClass}
            rows={2}
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder="https://…"
          />
        </label>
        <label className={labelClass}>
          Теги <span className="font-normal text-muted-foreground">(через запятую)</span>
          <input
            className={inputClass}
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="алгебра, 7 класс"
          />
        </label>
        <label className={labelClass}>
          Добавить файлы{" "}
          <span className="font-normal text-muted-foreground">
            (условия, изображения или конспекты)
          </span>
          <input
            className={inputClass}
            ref={fileInput}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.docx,.xlsx,.pptx,.txt,.csv"
            multiple
            onChange={(event) => setNewFiles(Array.from(event.target.files ?? []))}
          />
          {newFiles.length > 0 && (
            <span className="text-xs font-normal text-muted-foreground">
              Ожидают загрузки: {newFiles.map((file) => file.name).join(", ")}.
            </span>
          )}
        </label>
        {collections.length > 0 && (
          <fieldset className="grid gap-2 rounded-xl border p-3">
            <legend className="px-1 text-sm font-bold">Коллекции</legend>
            <div className="flex flex-wrap gap-3">
              {collections.map((collection) => (
                <label className="flex items-center gap-2 text-sm" key={collection.id}>
                  <input
                    type="checkbox"
                    checked={draft.collection_ids.includes(collection.id)}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        collection_ids: event.target.checked
                          ? [...draft.collection_ids, collection.id]
                          : draft.collection_ids.filter((id) => id !== collection.id),
                      })
                    }
                  />
                  {collection.title}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {attachedFiles.length > 0 && (
          <fieldset className="grid gap-2 rounded-xl border p-3">
            <legend className="px-1 text-sm font-bold">Приложенные файлы</legend>
            {attachedFiles.map((file) => (
              <label key={file.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.file_ids.includes(file.id)}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      file_ids: event.target.checked
                        ? [...draft.file_ids, file.id]
                        : draft.file_ids.filter((id) => id !== file.id),
                    })
                  }
                />
                {file.filename}
              </label>
            ))}
          </fieldset>
        )}
        {error && <FormError>{error}</FormError>}
        <div className="flex flex-wrap gap-2">
          {!hasContent && (
            <span className="w-full text-sm text-muted-foreground">
              Для сохранения добавьте условие, ссылку или файл.
            </span>
          )}
          <Button variant="primary" type="submit" loading={busy} disabled={!hasContent}>
            Сохранить материал
          </Button>
          <Button type="button" onClick={onCancel} disabled={busy}>
            Отмена
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

/** Рабочий личный банк UC-011. Состояния и данные получает только из API владельца. */
export function MaterialLibrary({
  onSelect,
  onCancel,
}: {
  onSelect: (material: Assignment) => void;
  onCancel?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [commandError, setError] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Assignment | null | "new">(onCancel ? "new" : null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [collectionName, setCollectionName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const cache = useSessionCache();
  const materialsQuery = useSessionQuery(
    keys.materialList(query, collectionId),
    (signal) => assignmentsApi.list(query, collectionId, signal),
    !onCancel,
  );
  const collectionsQuery = useSessionQuery(keys.collections, assignmentsApi.collections);
  const items = materialsQuery.data ?? [];
  const collections = collectionsQuery.data ?? [];
  const loading = materialsQuery.isPending || collectionsQuery.isPending;
  const queryError = materialsQuery.error ?? collectionsQuery.error;
  const error = commandError ?? (queryError ? describeError(queryError) : null);
  const refresh = async () => {
    setError(null);
    await cache.invalidate(keys.materials, keys.collections);
  };
  const save = async (
    input: AssignmentInput,
    files: File[],
    onUploaded: (file: File, id: string) => void,
  ) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setEditorError(null);
    try {
      const fileIds = [...input.file_ids];
      for (const file of files) {
        const uploaded = await assignmentsApi.uploadFile(file);
        fileIds.push(uploaded.id);
        onUploaded(file, uploaded.id);
      }
      const data = { ...input, file_ids: fileIds };
      if (editing === "new") {
        const created = await assignmentsApi.create(data);
        if (onCancel) {
          await refresh();
          onSelect(created);
          return;
        }
      } else if (editing) await assignmentsApi.update(editing.id, data);
      setEditing(null);
      await refresh();
    } catch (reason) {
      setEditorError(describeError(reason));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  const deleteMaterial = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.remove(id);
      setConfirmDelete(null);
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const createCollection = async (event: FormEvent) => {
    event.preventDefault();
    if (!collectionName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.createCollection(collectionName.trim());
      setCollectionName("");
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const renameCollection = async (id: string, title: string) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.renameCollection(id, title);
      await refresh();
      return true;
    } catch (reason) {
      setError(describeError(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const deleteCollection = async (id: string) => {
    if (!window.confirm("Удалить коллекцию? Материалы останутся в банке.")) return;
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.removeCollection(id);
      if (collectionId === id) setCollectionId("");
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const download = async (assignment: Assignment, file: Assignment["files"][number]) => {
    setError(null);
    try {
      const blob = await assignmentsApi.downloadFile(assignment.id, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setError(describeError(reason));
    }
  };
  return (
    <>
      {editing && (
        <MaterialEditor
          key={editing === "new" ? "new" : editing.id}
          current={editing === "new" ? null : editing}
          collections={collections}
          busy={busy}
          error={editorError}
          onCancel={() => {
            if (busy) return;
            if (onCancel) return onCancel();
            setEditing(null);
          }}
          onSave={save}
        />
      )}
      {!onCancel && (
        <>
          {" "}
          <section className="grid gap-4 rounded-3xl border bg-card p-5">
            <h2 className="m-0 text-xl font-extrabold">Коллекции</h2>
            <form
              onSubmit={(event) => void createCollection(event)}
              className="flex flex-wrap gap-2"
            >
              <input
                aria-label="Название новой коллекции"
                className={`${inputClass} min-w-48 flex-1`}
                maxLength={TITLE_LIMIT}
                value={collectionName}
                onChange={(event) => setCollectionName(event.target.value)}
                placeholder="Новая коллекция"
              />
              <Button
                icon={FolderPlus}
                variant="primary"
                disabled={busy || !collectionName.trim()}
                type="submit"
              >
                Создать коллекцию
              </Button>
            </form>
            {collections.length === 0 ? (
              <p className="m-0 text-sm text-muted-foreground">
                Коллекций пока нет. Они помогают группировать материалы без вложенных папок.
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {collections.map((item) => (
                  <CollectionRow
                    key={item.id}
                    value={item}
                    busy={busy}
                    onOpen={() => setCollectionId(item.id)}
                    onRename={(title) => renameCollection(item.id, title)}
                    onRemove={() => void deleteCollection(item.id)}
                  />
                ))}
              </ul>
            )}
          </section>
          <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-xl font-extrabold">Личный банк</h2>
              {!editing && (
                <Button
                  icon={Plus}
                  variant="primary"
                  onClick={() => {
                    setEditorError(null);
                    setEditing("new");
                  }}
                >
                  Новый материал
                </Button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="relative">
                <Search
                  size={18}
                  aria-hidden="true"
                  className="absolute top-3 left-3 text-muted-foreground"
                />
                <span className="sr-only">Поиск по названию</span>
                <input
                  className={`${inputClass} pl-10`}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск по названию…"
                />
              </label>
              <select
                aria-label="Фильтр по коллекции"
                className={inputClass}
                value={collectionId}
                onChange={(event) => setCollectionId(event.target.value)}
              >
                <option value="">Все коллекции</option>
                {collections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </div>
            {error && (
              <div className="grid gap-2 rounded-xl border border-destructive bg-card p-4">
                <p className="m-0 text-sm text-destructive" role="alert">
                  {error}
                </p>
                <div>
                  <Button onClick={() => void refresh()}>Повторить</Button>
                </div>
              </div>
            )}
            {loading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Загружаем материалы…
              </p>
            ) : items.length === 0 && !error ? (
              <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
                <BookOpen className="mx-auto mb-3 text-primary" size={32} />
                <h3 className="m-0 text-lg font-extrabold">
                  {query || collectionId ? "Ничего не найдено" : "Пока нет материалов"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {query || collectionId
                    ? "Измените запрос или фильтр."
                    : "Создайте первое задание: достаточно записать условие."}
                </p>
                {!query && !collectionId && (
                  <Button icon={Plus} variant="primary" onClick={() => setEditing("new")}>
                    Создать материал
                  </Button>
                )}
              </div>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="grid content-between gap-4 rounded-2xl border bg-card p-5 shadow-sm"
                  >
                    <div className="grid gap-2">
                      <h3 className="m-0 font-[family-name:var(--font-display)] text-lg font-bold">
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="m-0 text-sm text-muted-foreground">{item.description}</p>
                      )}
                      <p className="m-0 whitespace-pre-wrap break-words text-sm">
                        {item.text.slice(0, 400)}
                        {item.text.length > 400 ? "…" : ""}
                      </p>
                      {item.text && (
                        <CabinetDetails title="Посмотреть условие">
                          <RichText value={item.text} />
                        </CabinetDetails>
                      )}
                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-secondary px-2 py-1 text-xs font-semibold"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.links.map((link) => (
                        <a
                          key={link}
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="max-w-full truncate text-xs font-bold text-primary underline"
                        >
                          {link}
                        </a>
                      ))}
                      {item.files.length > 0 && (
                        <div className="grid gap-1.5">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Paperclip size={13} aria-hidden="true" />
                            Файлы
                          </span>
                          {item.files.map((file) => (
                            <button
                              type="button"
                              key={file.id}
                              className="flex max-w-full items-center gap-1.5 truncate text-left text-xs font-semibold text-primary underline"
                              onClick={() => void download(item, file)}
                            >
                              <Download size={14} aria-hidden="true" />
                              {file.filename}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 border-t pt-3">
                      {!onCancel && (
                        <CabinetLink
                          className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                          href={workContextHref({ materialId: item.id })}
                        >
                          Отправить ученику
                        </CabinetLink>
                      )}
                      <Button size="sm" onClick={() => onSelect(item)}>
                        Выбрать материал
                      </Button>
                      <Button
                        icon={Pencil}
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setEditorError(null);
                          setEditing(item);
                        }}
                      >
                        Изменить
                      </Button>
                      {confirmDelete === item.id ? (
                        <>
                          <span className="self-center text-xs font-bold text-destructive">
                            Удалить окончательно?
                          </span>
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void deleteMaterial(item.id)}
                          >
                            Да, удалить
                          </Button>
                          <Button size="sm" onClick={() => setConfirmDelete(null)}>
                            Нет
                          </Button>
                        </>
                      ) : (
                        <Button
                          icon={Trash2}
                          size="sm"
                          disabled={busy}
                          onClick={() => setConfirmDelete(item.id)}
                        >
                          Удалить
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}{" "}
    </>
  );
}
