import { Suspense } from "react";
import { RichText } from "../rich-text";
import { TestPrint } from "./test-print";
import { isChoice } from "./model";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeWorkError } from "../../api/works";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactive-tests";
import { Button } from "@/shared/cabinet/ui/button";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
export function TestPreview({ saved }: { saved: InteractiveTest }) {
  const read = useSessionQuery(keys.testPreview(saved.id, saved.content_version), (signal) =>
    interactiveTestsApi.preview(saved.id, saved.content_version, signal),
  );
  if (read.error)
    return (
      <div role="alert" className="grid gap-3">
        {describeWorkError(read.error)}
        <Button onClick={() => void read.refetch()}>Повторить</Button>
      </div>
    );
  const preview = read.data;
  if (!preview) return <p role="status">Готовим PDF…</p>;
  return (
    <section className="grid min-w-0 gap-3" aria-label="Предварительный просмотр">
      <p className="m-0 text-sm">
        Выберите «Сохранить как PDF» в окне печати. Ключи печатаются отдельно.
      </p>
      <Suspense fallback={<p role="status">Готовим предпросмотр…</p>}>
        <TestPrint test={saved} preview={preview}>
          {(images) =>
            preview.items.map((item, index) => (
              <div key={item.id} className="grid gap-2 rounded-xl bg-secondary/50 p-3">
                <p className="m-0 text-sm font-bold">Вопрос {index + 1}</p>
                <RichText value={item.text} />
                {item.links.map((link) => (
                  <span key={link} className="break-all text-sm">
                    {link}
                  </span>
                ))}
                {item.file_ids.map((id) => {
                  const url = images?.get(id);
                  return url ? (
                    <img
                      key={id}
                      src={url}
                      alt="Иллюстрация к заданию"
                      className="max-h-96 max-w-full rounded-lg object-contain"
                    />
                  ) : null;
                })}
                {isChoice(item.answer_type) ? (
                  item.options.map((option, i) => (
                    <label key={i} className="flex gap-2 text-sm">
                      <input
                        type={item.answer_type === "single" ? "radio" : "checkbox"}
                        name={`preview-${item.id}`}
                      />
                      {option}
                    </label>
                  ))
                ) : (
                  <textarea
                    className={inputClass}
                    aria-label={`Ответ на вопрос ${index + 1}`}
                    rows={item.answer_type === "short" ? 1 : 3}
                  />
                )}
              </div>
            ))
          }
        </TestPrint>
      </Suspense>
      <p className="m-0 text-xs text-muted-foreground">
        Просмотр не создаёт попытку и не сохраняет ответы.
      </p>
    </section>
  );
}
