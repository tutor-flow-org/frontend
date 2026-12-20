import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { Printer } from "lucide-react";
import { Button } from "../../../../shared/cabinet/ui/button";
import {
  interactiveTestsApi,
  type InteractiveTest,
  type TestPreview,
} from "../../api/interactive-tests";
import { worksApi } from "../../api/works";
import RichTextContent from "../rich-text-content";
import { testImageTypes } from "../../api/attachment-blob";
import { isChoice } from "./model";
import "../print.css";

const ATTACHMENT_BATCH = 6;
type PrintMode = "worksheet" | "keys";

export function TestPrint({
  test,
  preview = test,
  work,
  children,
}: {
  test: InteractiveTest | TestPreview;
  preview?: TestPreview;
  work?: { workId: string; itemId: string; cardId?: string };
  children?: (images: ReadonlyMap<string, string> | null) => ReactNode;
}) {
  const hasFiles = preview.items.some((item) => item.file_ids.length > 0);
  const [images, setImages] = useState<Map<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<PrintMode | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const workId = work?.workId;
  const itemId = work?.itemId;

  useEffect(() => {
    const close = () => setMode(null);
    window.addEventListener("afterprint", close);
    return () => window.removeEventListener("afterprint", close);
  }, []);

  useEffect(() => {
    if (!hasFiles) return;
    const controller = new AbortController();
    const images = new Map<string, string>();
    const fileIds = [...new Set(preview.items.flatMap((item) => item.file_ids))];

    void (async () => {
      try {
        for (let index = 0; index < fileIds.length; index += ATTACHMENT_BATCH) {
          const chunk = fileIds.slice(index, index + ATTACHMENT_BATCH);
          await Promise.all(
            chunk.map(async (id) => {
              const blob =
                workId && itemId
                  ? await worksApi.file(workId, itemId, id, work?.cardId, controller.signal)
                  : await interactiveTestsApi.downloadFile(test.id, id, controller.signal);
              controller.signal.throwIfAborted();
              if (testImageTypes.has(blob.type)) images.set(id, URL.createObjectURL(blob));
            }),
          );
        }
        setImages(images);
      } catch {
        if (!controller.signal.aborted) {
          controller.abort();
          setFailed(true);
        }
      }
    })();
    return () => {
      controller.abort();
      for (const url of images.values()) URL.revokeObjectURL(url);
    };
  }, [test.id, preview, hasFiles, attempt, itemId, workId, work?.cardId]);

  const print = async (target: PrintMode) => {
    if (mode !== null) return;
    flushSync(() => setMode(target));
    try {
      const pictures = Array.from(sheet.current?.querySelectorAll<HTMLImageElement>("img") ?? []);
      await Promise.all([document.fonts.ready, ...pictures.map((picture) => picture.decode())]);
      if (sheet.current) window.print();
    } catch {
      setMode(null);
      setImages(null);
      setFailed(true);
    }
  };

  return (
    <div className="grid gap-2">
      {(!("ready" in test) || test.ready) && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            icon={Printer}
            disabled={mode !== null || (hasFiles && !images)}
            onClick={() => void print("worksheet")}
          >
            {"ready" in test ? "Распечатать тест" : "Открыть печать / PDF"}
          </Button>
          {"ready" in test && (
            <Button
              type="button"
              icon={Printer}
              disabled={mode !== null}
              onClick={() => void print("keys")}
            >
              Распечатать ключи
            </Button>
          )}
        </div>
      )}
      {failed && (
        <div role="alert" className="grid gap-1">
          Не удалось загрузить вложения теста.
          <Button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {hasFiles && !images && !failed && <p role="status">Готовим вложения…</p>}
      {children?.(images)}
      {mode &&
        createPortal(
          <div className="print-root" ref={sheet}>
            <article data-print-kind={mode}>
              <header className="pr-head">
                <h1 className="pr-title">{test.title}</h1>
                {mode === "keys" && "ready" in test ? (
                  <p className="pr-meta">
                    Лист ключей для преподавателя · Баллов:{" "}
                    {test.items.reduce((sum, item) => sum + item.points, 0)}
                  </p>
                ) : (
                  <div className="pr-fields">
                    <div className="pr-field">
                      Имя <span />
                    </div>
                    <div className="pr-field">
                      Дата <span />
                    </div>
                  </div>
                )}
              </header>
              {mode === "keys" && "ready" in test ? (
                <ol className="pr-tasks pr-test-list">
                  {test.items.map((item, index) => (
                    <li key={item.id} className="pr-task">
                      <b className="pr-num">{index + 1}.</b>
                      <div className="pr-body">
                        <p className="pr-key">
                          {isChoice(item.answer_type)
                            ? item.correct_indices
                                .map((key) => `Вариант ${key + 1} — ${item.options[key]}`)
                                .join(" · ")
                            : item.answer_type === "short" && item.answer_key
                              ? item.answer_key.split(/\r?\n/).filter(Boolean).join(" или ")
                              : (item.answer_key ?? "Ручная проверка")}
                          {" · "}
                          {item.points} б.
                        </p>
                        {item.criteria && <p>{item.criteria}</p>}
                        {item.explanation && <RichTextContent value={item.explanation} />}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <ol className="pr-tasks pr-test-list">
                  {preview.items.map((item, index) => (
                    <li key={item.id} className="pr-task">
                      <b className="pr-num">{index + 1}.</b>
                      <div className="pr-body">
                        <RichTextContent value={item.text} />
                        {item.links.map((link, index) => (
                          <p key={index} className="break-all">
                            {link}
                          </p>
                        ))}
                        {item.file_ids.map((id) => {
                          const url = images?.get(id);
                          return url ? (
                            <img
                              key={id}
                              className="pr-image"
                              src={url}
                              alt="Иллюстрация к заданию"
                            />
                          ) : null;
                        })}
                        {images && item.file_ids.some((id) => !images.has(id)) && (
                          <p className="pr-place">Дополнительные файлы доступны в TutorFlow</p>
                        )}
                        {isChoice(item.answer_type) ? (
                          <ol className="pr-options">
                            {item.options.map((option, index) => (
                              <li key={index}>□ {option}</li>
                            ))}
                          </ol>
                        ) : (
                          <div className="pr-lines" aria-label="Место для ответа">
                            <i />
                            {item.answer_type === "free" && (
                              <>
                                <i />
                                <i />
                                <i />
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </article>
          </div>,
          document.body,
        )}
    </div>
  );
}
