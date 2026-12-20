import { TITLE_LIMIT } from "../limits";
import { useState } from "react";
import {
  interactiveTestsApi,
  type BankQuestion,
  type QuestionSpec,
} from "../../api/interactive-tests";
import { assignmentsApi } from "../../api/assignments";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { QuestionEditor } from "./question-editor";
import { blankQuestion, questionSpec, answerLabels } from "./model";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";

type Draft = {
  id?: string;
  title: string;
  spec: QuestionSpec;
  tags: string;
  collections: string[];
};
const draftOf = (item: BankQuestion): Draft => ({
  id: item.id,
  title: item.title,
  spec: questionSpec(item),
  tags: item.tags.join(", "),
  collections: item.collection_ids,
});
export function QuestionBank() {
  const [search, setSearch] = useState("");
  const query = useSessionQuery(keys.questionList(), (signal) =>
    interactiveTestsApi.listQuestions("", signal),
  );
  const collections = useSessionQuery(keys.collections, assignmentsApi.collections);
  const cache = useSessionCache();
  const [draft, setDraft] = useState<Draft | null>(null),
    [removeId, setRemoveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const run = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      await cache.invalidate(keys.questions);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    draft &&
    run(async () => {
      const body = {
        ...draft.spec,
        title: draft.title.trim() || null,
        tags: [
          ...new Set(
            draft.tags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ],
        collection_ids: draft.collections,
      };
      const saved = draft.id
        ? await interactiveTestsApi.updateQuestion(draft.id, body)
        : await interactiveTestsApi.createQuestion(body);
      setDraft(draftOf(saved));
      setMessage("Вопрос сохранён в банк. Выданные работы и существующие тесты не изменились.");
    });
  const upload = (files: FileList | null) => {
    if (!files || !draft) return;
    void run(async () => {
      for (const file of Array.from(files)) {
        const uploaded = await assignmentsApi.uploadFile(file);
        setDraft((old) =>
          old
            ? { ...old, spec: { ...old.spec, file_ids: [...old.spec.file_ids, uploaded.id] } }
            : old,
        );
      }
      setMessage("Вложения загружены. Сохраните вопрос.");
    });
  };
  const download = (questionId: string, fileId: string) =>
    run(async () => {
      const blob = await interactiveTestsApi.downloadQuestionFile(questionId, fileId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "материал-вопроса";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  const queryError = query.error ?? collections.error;
  return (
    <section className="grid min-w-0 gap-4" aria-label="Банк вопросов">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Банк отдельных вопросов</h2>
        <Button
          disabled={busy}
          onClick={() => {
            setError("");
            setMessage("");
            setDraft({ title: "", spec: blankQuestion(), tags: "", collections: [] });
          }}
        >
          Создать вопрос
        </Button>
      </div>
      <label className={labelClass}>
        Поиск вопросов
        <input
          className={inputClass}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {query.isPending && <p role="status">Загружаем банк вопросов…</p>}
      {(queryError || error) && (
        <div role="alert">
          <p>{error || describeError(queryError)}</p>
          <Button
            disabled={busy}
            onClick={() => {
              void query.refetch();
              void collections.refetch();
            }}
          >
            Повторить загрузку банка
          </Button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {query.data
        ?.filter((item) =>
          `${item.title} ${item.tags.join(" ")}`
            .toLocaleLowerCase()
            .includes(search.toLocaleLowerCase()),
        )
        .map((item) => (
          <div key={item.id} className="grid min-w-0 gap-2 rounded-xl border p-3 break-words">
            <b>
              {item.title} ({answerLabels[item.answer_type]})
            </b>
            <span>{item.ready ? "Готов к использованию" : "Черновик"}</span>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                aria-label={`Редактировать ${item.title}`}
                onClick={() => setDraft(draftOf(item))}
              >
                Редактировать
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const copy = await interactiveTestsApi.copyQuestion(item.id);
                    setDraft(draftOf(copy));
                    setMessage("Копия вопроса создана.");
                  })
                }
              >
                Копировать вопрос
              </Button>
              <Button disabled={busy} onClick={() => setRemoveId(item.id)}>
                Удалить вопрос
              </Button>
            </div>
          </div>
        ))}
      {query.data?.length === 0 && <p>В банке пока нет отдельных вопросов.</p>}
      {removeId && (
        <div className="grid min-w-0 gap-2 rounded-xl border p-3 break-words">
          <p>Удалить вопрос из банка? Копии в тестах и выданных работах сохранятся.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await interactiveTestsApi.removeQuestion(removeId);
                  if (draft?.id === removeId) setDraft(null);
                  setRemoveId(null);
                  setMessage("Вопрос удалён из банка.");
                })
              }
            >
              Подтвердить удаление вопроса
            </Button>
            <Button disabled={busy} onClick={() => setRemoveId(null)}>
              Отмена
            </Button>
          </div>
        </div>
      )}
      {draft && (
        <fieldset disabled={busy} className="grid min-w-0 gap-3 rounded-2xl border p-4">
          <label className={labelClass}>
            Название вопроса
            <input
              className={inputClass}
              value={draft.title}
              maxLength={TITLE_LIMIT}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <QuestionEditor
            spec={draft.spec}
            index={0}
            count={1}
            onChange={(spec) => setDraft({ ...draft, spec })}
            onMove={() => {}}
            onCopy={() =>
              setDraft({
                ...draft,
                id: undefined,
                title: `${draft.title} — копия`.slice(0, TITLE_LIMIT),
              })
            }
            onRemove={() => (draft.id ? setRemoveId(draft.id) : setDraft(null))}
          />
          <label className={labelClass}>
            Теги через запятую
            <input
              className={inputClass}
              value={draft.tags}
              onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
            />
          </label>
          <fieldset className="grid gap-2">
            <legend className="font-bold">Коллекции</legend>
            {collections.data?.map((collection) => (
              <label key={collection.id} className="flex gap-2">
                <input
                  type="checkbox"
                  checked={draft.collections.includes(collection.id)}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      collections: draft.collections.includes(collection.id)
                        ? draft.collections.filter((id) => id !== collection.id)
                        : [...draft.collections, collection.id],
                    })
                  }
                />
                {collection.title}
              </label>
            ))}
          </fieldset>
          <label className={labelClass}>
            Прикрепить файлы
            <input
              className="min-w-0 w-full max-w-full text-sm"
              type="file"
              multiple
              onChange={(event) => upload(event.target.files)}
            />
          </label>
          {draft.spec.file_ids.map((fileId, index) => (
            <div key={fileId} className="flex flex-wrap gap-2">
              {draft.id && (
                <Button
                  disabled={
                    !query.data?.find((item) => item.id === draft.id)?.file_ids.includes(fileId)
                  }
                  onClick={() => void download(draft.id!, fileId)}
                >
                  Скачать вложение {index + 1}
                </Button>
              )}
              <Button
                onClick={() =>
                  setDraft({
                    ...draft,
                    spec: {
                      ...draft.spec,
                      file_ids: draft.spec.file_ids.filter((id) => id !== fileId),
                    },
                  })
                }
              >
                Убрать вложение {index + 1}
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void save()}>
              Сохранить вопрос
            </Button>
            <Button disabled={busy} onClick={() => setDraft(null)}>
              Закрыть редактор вопроса
            </Button>
          </div>
        </fieldset>
      )}
    </section>
  );
}
