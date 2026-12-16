import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { Button } from "../../../../shared/cabinet/ui/button";
import { interactiveTestsApi, type TestPreview } from "../../api/interactive-tests";
import RichTextContent from "../rich-text-content";
import { isChoice } from "./model";
import "../print.css";

const IMAGE_TYPES = new Set(["image/gif", "image/jpeg", "image/png", "image/webp"]);
const ATTACHMENT_BATCH = 6;

export function TestPrint({ test }: { test: TestPreview }) {
  const hasFiles = test.items.some((item) => item.file_ids.length > 0);
  const [images, setImages] = useState<Map<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hasFiles) return;
    const controller = new AbortController();
    const images = new Map<string, string>();
    const fileIds = [...new Set(test.items.flatMap((item) => item.file_ids))];

    void (async () => {
      try {
        for (let index = 0; index < fileIds.length; index += ATTACHMENT_BATCH) {
          const chunk = fileIds.slice(index, index + ATTACHMENT_BATCH);
          await Promise.all(
            chunk.map(async (id) => {
              const blob = await interactiveTestsApi.downloadFile(test.id, id, controller.signal);
              controller.signal.throwIfAborted();
              if (IMAGE_TYPES.has(blob.type)) images.set(id, URL.createObjectURL(blob));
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
  }, [test, hasFiles, attempt]);

  const print = async () => {
    const pictures = Array.from(document.querySelectorAll<HTMLImageElement>(".print-root img"));
    await Promise.allSettled([
      document.fonts.ready,
      ...pictures.map((picture) => picture.decode()),
    ]);
    window.print();
  };

  return (
    <>
      <div className="grid gap-2">
        <Button icon={Printer} disabled={hasFiles && !images} onClick={() => void print()}>
          Распечатать тест
        </Button>
        {failed && (
          <div role="alert" className="grid gap-1">
            Не удалось загрузить вложения для печати.
            <Button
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
      </div>
      {createPortal(
        <div className="print-root">
          <article>
            <header className="pr-head">
              <h1 className="pr-title">{test.title}</h1>
              <div className="pr-fields">
                <div className="pr-field">
                  Имя <span />
                </div>
                <div className="pr-field">
                  Дата <span />
                </div>
              </div>
            </header>
            <ol className="pr-tasks">
              {test.items.map((item, index) => (
                <li key={item.id} className="pr-task">
                  <b className="pr-num">{index + 1}.</b>
                  <div className="pr-body">
                    <RichTextContent value={item.text} />
                    {item.links.map((link, index) => (
                      <span key={index} className="break-all">
                        {link}
                      </span>
                    ))}
                    {item.file_ids.map((id) => {
                      const url = images?.get(id);
                      return url ? (
                        <img key={id} className="pr-image" src={url} alt="Иллюстрация к заданию" />
                      ) : null;
                    })}
                    {images && item.file_ids.some((id) => !images.has(id)) && (
                      <div className="pr-place">Дополнительные файлы доступны в TutorFlow</div>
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
          </article>
        </div>,
        document.body,
      )}
    </>
  );
}
