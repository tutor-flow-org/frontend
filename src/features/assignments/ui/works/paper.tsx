import { ApiError } from "@/shared/api/client";
import { useState } from "react";
import { Button } from "@/shared/cabinet/ui/button";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { studyApi } from "../../api/study";
import {
  describeWorkError,
  type TestPreview,
  type TestAttemptTarget,
  type TestAttempt,
} from "../../api/works";
import { TestPrint } from "../tests/test-print";

const maxPages = 12;
const maxFile = 5 * 1024 * 1024;
const maxTotal = 14 * 1024 * 1024;
const formats = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
function readPage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
function Original({ page, index }: { page: string; index: number }) {
  return page.startsWith("data:application/pdf;base64,") ? (
    <a
      download={"scan-" + (index + 1) + ".pdf"}
      href={page}
      className="font-bold text-primary underline"
    >
      Скачать скан PDF
    </a>
  ) : (
    <details className="min-w-0">
      <summary className="cursor-pointer text-sm">
        <img
          loading="lazy"
          className="mb-1 inline-block h-32 max-w-full rounded-lg object-contain"
          src={page}
          alt={"Страница " + (index + 1)}
        />{" "}
        Увеличить
      </summary>
      <img className="w-full rounded-xl" src={page} alt={"Оригинал " + (index + 1)} />
    </details>
  );
}
export function SubmittedPages({ workId, itemId }: { workId: string; itemId: string }) {
  const result = useSessionQuery(keys.paperPages(workId, itemId), (signal) =>
    studyApi.pages(workId, itemId, signal),
  );
  if (result.isPending) return <p role="status">Загружаем решение…</p>;
  if (result.error)
    return (
      <Button type="button" onClick={() => void result.refetch()}>
        Повторить загрузку решения
      </Button>
    );
  return (
    <section className="grid gap-3">
      <strong>Решение на бумаге</strong>
      {result.data.map((page, index) => (
        <div key={index}>
          Страница {index + 1}
          <Original page={page} index={index} />
        </div>
      ))}
    </section>
  );
}
type Page = { version: string; id: string; data: string; size: number; name: string };
export function PaperSubmission({
  test,
  target,
  apply,
}: {
  test: TestPreview;
  target: TestAttemptTarget & { paper_version: string };
  apply: (next: TestAttempt) => Promise<unknown>;
}) {
  const [pages, setPages] = useState<Page[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const stale = pages.some((page) => page.version !== target.paper_version);
  function move(i: number, to: number) {
    const copy = pages.slice();
    copy.splice(to, 0, ...copy.splice(i, 1));
    setPages(copy);
  }
  async function add(files: File[]) {
    if (stale || busy) return;
    setError("");
    setConfirm(false);
    if (
      files.some((f) => !formats.includes(f.type) || !f.size || f.size > maxFile) ||
      files.length + pages.length > maxPages ||
      [...pages, ...files].reduce((n, f) => n + f.size, 0) > maxTotal
    ) {
      setError("Проверьте тип, количество и размер файлов.");
      return;
    }
    setBusy(true);
    try {
      const next = await Promise.all(
        files.map(async (file) => ({
          version: target.paper_version,
          name: file.name,
          size: file.size,
          id: crypto.randomUUID(),
          data: await readPage(file),
        })),
      );
      setPages([...pages, ...next]);
    } catch {
      setError("Не удалось прочитать файл. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (stale || busy || !pages.length) return;
    setError("");
    setBusy(true);
    try {
      await apply(await studyApi.submit({ ...target, pages: pages.map((p) => p.data) }));
    } catch (reason) {
      setError(
        reason instanceof ApiError && reason.code === "assignment_test_version_conflict"
          ? "Работа изменилась. Сохраните оригиналы страниц и свяжитесь с преподавателем перед новой сдачей."
          : describeWorkError(reason),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className="grid min-w-0 gap-3 border-0 p-0">
      <legend className="mb-2 font-bold">Решение на бумаге</legend>
      <TestPrint
        test={test}
        work={{ workId: target.work_id, itemId: target.item_id, cardId: target.card_id }}
      />
      <p className="text-sm">
        В окне печати выберите «Сохранить как PDF». Решите задания и прикрепите страницы по порядку.
      </p>
      <label className="grid min-w-0 gap-2 font-bold">
        Фото или скан
        <input
          className="w-full min-w-0 text-sm"
          type="file"
          disabled={stale}
          accept={formats.join(",")}
          multiple
          onChange={(event) => {
            void add(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        До 12 файлов JPEG, PNG, WebP или PDF. До 5 МБ каждый, всего до 14 МБ. До сдачи файлы
        остаются на этой странице.
      </p>
      {stale && (
        <p role="alert" className="text-sm text-destructive">
          Задание изменилось. Сверьте новое условие и удалите страницы старого варианта, затем
          прикрепите решение заново.
        </p>
      )}
      {pages.map((page, i) => (
        <div key={page.id} className="grid min-w-0 gap-2 rounded-xl border p-3">
          <strong>
            {i + 1}. {page.name}
          </strong>
          <Original page={page.data} index={i} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!i} onClick={() => move(i, i - 1)}>
              Вверх
            </Button>
            <Button size="sm" disabled={i === pages.length - 1} onClick={() => move(i, i + 1)}>
              Вниз
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setPages(pages.filter((p) => p !== page));
                setConfirm(false);
              }}
            >
              Удалить
            </Button>
          </div>
        </div>
      ))}
      {confirm && !stale && <p>После сдачи заменить страницы нельзя.</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          loading={busy}
          disabled={!pages.length || stale}
          onClick={() => (confirm ? void send() : setConfirm(true))}
        >
          {confirm ? "Подтвердить сдачу" : "Сдать решение"}
        </Button>
        {confirm && <Button onClick={() => setConfirm(false)}>Назад</Button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
