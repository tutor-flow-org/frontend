import { RichText } from "../rich-text";
import { useState, type ReactNode } from "react";
import { worksApi, type QuestionPreview, type WorkItem } from "../../api/works";
import type { MaterialFile } from "../../api/assignments";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";

function SafeLinks({ links }: { links: string[] }) {
  return (
    <ul className="grid gap-1">
      {links
        .filter((link) => /^https?:\/\//i.test(link))
        .map((link) => (
          <li key={link}>
            <a
              className="break-all underline"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link}
            </a>
          </li>
        ))}
    </ul>
  );
}

export function WorkContent({
  item,
  files,
  workId,
  cardId,
  questionOrder,
  renderAnswer,
}: {
  item: WorkItem;
  files: MaterialFile[];
  workId: string;
  cardId?: string;
  questionOrder?: string[];
  renderAnswer?: (question: QuestionPreview, index: number) => ReactNode;
}) {
  const [error, setError] = useState("");
  const fileIds = new Set(
    item.material?.file_ids ?? item.test?.items.flatMap((question) => question.file_ids) ?? [],
  );
  const download = async (file: MaterialFile) => {
    setError("");
    try {
      const blob = await worksApi.file(workId, item.id, file.id, cardId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(describeError(caught));
    }
  };
  const questions = item.test?.items ?? [];
  const byId = new Map(questions.map((question) => [question.id, question]));
  const ordered = questionOrder
    ? questionOrder.flatMap((id) => {
        const question = byId.get(id);
        return question ? [question] : [];
      })
    : questions;
  const submission = "submission" in item ? item.submission : null;
  return (
    <div className="grid gap-2 break-words">
      <h3 className="font-bold">{item.material?.title ?? item.test?.title}</h3>
      {item.material && (
        <>
          {item.material.description && <p>{item.material.description}</p>}
          <RichText value={item.material.text} />
          <SafeLinks links={item.material.links} />
        </>
      )}
      {item.test && (
        <>
          {submission && <p className="text-sm font-bold">Тест сдан</p>}
          <ol className="grid list-decimal gap-3 pl-5">
            {ordered.map((question, index) => {
              const answer = submission?.answers[question.id];
              const score = submission?.automatic_points[question.id];
              return (
                <li key={question.id} className="grid gap-1">
                  <RichText value={question.text} />
                  <SafeLinks links={question.links} />
                  {renderAnswer ? (
                    renderAnswer(question, index)
                  ) : (
                    <ul className="list-disc pl-5">
                      {question.options.map((option, index) => (
                        <li key={index}>{option}</li>
                      ))}
                    </ul>
                  )}
                  {submission && (
                    <div className="grid gap-1 rounded-lg bg-secondary/60 p-2 text-sm">
                      <p className="whitespace-pre-wrap">
                        Ответ ученика:{" "}
                        {typeof answer === "string"
                          ? answer
                          : answer?.map((option) => question.options[option]).join(", ") ||
                            "Пропущен"}
                      </p>
                      {score !== undefined && <p>Баллы за выбор варианта: {score}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
      {files
        .filter((file) => fileIds.has(file.id))
        .map((file) => (
          <div key={file.id}>
            <Button onClick={() => void download(file)}>{file.filename}</Button>
          </div>
        ))}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
