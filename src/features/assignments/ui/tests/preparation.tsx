import { useState } from "react";
import { useSearch } from "@/app/router";
import { teacherRoutes } from "@/config/routes";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { assignmentsApi } from "../../api/assignments";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactive-tests";
import { agentLabel } from "../agent-label";
import { studyApi, agentError } from "../../api/study";
import { blankQuestion, questionSpec } from "./model";

export function Preparation({ onReady }: { onReady: (test: InteractiveTest) => void }) {
  const source = new URLSearchParams(useSearch()).get("source");
  const [selected, setSelected] = useState<string[]>(source ? [source] : []);
  const materials = useSessionQuery(keys.materialList(), (signal) =>
    assignmentsApi.list("", "", signal),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chosen = materials.data?.filter((m) => selected.includes(m.id)) ?? [];
  async function generate(mode: "extract" | "compose" | "manual") {
    setBusy(true);
    setError("");
    try {
      const questions =
        mode === "manual"
          ? chosen.map((m) => ({
              ...blankQuestion(),
              text: m.text,
              links: m.links,
              file_ids: m.files.map((file) => file.id),
              source: m.title,
            }))
          : await studyApi.prepare({ mode, assignment_ids: chosen.map((m) => m.id) });
      if (!questions.length) {
        setError("Задачи не найдены. Проверьте материал или выберите другой.");
        return;
      }
      onReady(
        await interactiveTestsApi.create({
          title: chosen[0]?.title ?? null,
          items: questions.map((q) => ({ question: questionSpec(q) })),
          shuffle: false,
          time_limit_seconds: null,
        }),
      );
    } catch (e) {
      setError(agentError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid min-w-0 gap-4 rounded-3xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-xl font-extrabold">Из моих материалов</h2>
        <CabinetLink href={teacherRoutes.tasksCreate}>Добавить текст, PDF или фото</CabinetLink>
      </div>
      {materials.isPending ? (
        <p role="status">Загружаем материалы…</p>
      ) : materials.error ? (
        <Button onClick={() => void materials.refetch()}>Повторить загрузку материалов</Button>
      ) : materials.data?.length ? (
        <fieldset disabled={busy} className="grid min-w-0 gap-2 border-0 p-0">
          <legend className="mb-2 text-sm text-muted-foreground">
            Выберите до восьми материалов. {agentLabel} предложит редактируемый черновик.
          </legend>
          <div className="grid max-h-72 gap-2 overflow-auto sm:grid-cols-2">
            {materials.data.map((m) => (
              <label
                aria-label={m.title}
                key={m.id}
                className="flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 has-[:checked]:border-primary has-[:checked]:bg-accent"
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  checked={selected.includes(m.id)}
                  disabled={chosen.length >= 8 && !selected.includes(m.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, m.id] : selected.filter((id) => id !== m.id),
                    )
                  }
                />
                <span className="min-w-0">
                  <strong>{m.title}</strong>
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {m.text || m.files.map((f) => f.filename).join(", ")}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              disabled={!chosen.length}
              variant="primary"
              onClick={() => void generate("extract")}
            >
              Извлечь задачи
            </Button>
            <Button disabled={!chosen.length} onClick={() => void generate("compose")}>
              Составить задания
            </Button>
            <Button disabled={!chosen.length} onClick={() => void generate("manual")}>
              Взять без изменений
            </Button>
          </div>
          {chosen.some((m) => m.files.length > 0) && (
            <p className="text-sm">
              «Взять без изменений» добавит исходные файлы в работу ученика. Проверьте, что в них
              нет ключей.
            </p>
          )}
          {busy && <p role="status">Готовим черновик…</p>}
        </fieldset>
      ) : (
        <p>Пока нет материалов. Добавьте первый или создайте тест вручную.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
