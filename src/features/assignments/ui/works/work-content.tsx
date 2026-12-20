import { Download } from "lucide-react";
import { MaterialPdf } from "./material-pdf";
import { RichText } from "../rich-text";
import { useState, type ReactNode } from "react";
import { worksApi, type QuestionPreview, type WorkItem } from "../../api/works";
import type { MaterialFile } from "../../api/assignments";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useSessionCache } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { WorkImage } from "../work-image";
import { testImageTypes } from "../../api/attachment-blob";

function LearnerPrompt({ question }: { question: QuestionPreview }) {
  const { exam_number: number, text } = question;
  const split = text.indexOf("\n");
  if ((number === 4 || number === 5 || number === 17) && split > 0)
    return (
      <div data-learner-question data-exam={number}>
        <RichText value={text.slice(0, split)} />
        <RichText value={text.slice(split + 1)} />
      </div>
    );
  return (
    <div data-learner-question>
      <RichText value={text} />
    </div>
  );
}

function SafeLinks({ links }: { links: string[] }) {
  return (
    <ul className="m-0 grid list-none gap-1 p-0">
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
  renderFeedback,
  showCopy = true,
  activeIndex,
  learnerView = false,
}: {
  item: WorkItem;
  files: MaterialFile[];
  workId: string;
  cardId?: string;
  questionOrder?: string[];
  renderAnswer?: (question: QuestionPreview, index: number) => ReactNode;
  renderFeedback?: (question: QuestionPreview, index: number) => ReactNode;
  showCopy?: boolean;
  activeIndex?: number;
  learnerView?: boolean;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const cache = useSessionCache();
  const save = async () => {
    if (saving || saved) return;
    setSaving(true);
    setError("");
    try {
      await worksApi.saveToBank(workId, item.id);
      setSaved(true);
      await cache.invalidate(keys.materials, keys.tests, keys.questions);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setSaving(false);
    }
  };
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
  const imageIds = new Set(
    files.filter((file) => testImageTypes.has(file.media_type)).map((file) => file.id),
  );
  const submission = "submission" in item ? item.submission : null;
  const order = questionOrder ?? submission?.question_order;
  const byId = new Map(questions.map((question) => [question.id, question]));
  const ordered = order
    ? order.flatMap((id) => {
        const question = byId.get(id);
        return question ? [question] : [];
      })
    : questions;
  return (
    <div className="grid min-w-0 gap-2 [overflow-wrap:anywhere]">
      {!learnerView && activeIndex === undefined && (
        <h3 className="font-bold">{item.material?.title ?? item.test?.title}</h3>
      )}
      {!cardId && showCopy && (
        <div>
          <Button type="button" disabled={saving || saved} onClick={() => void save()}>
            {saved ? "Копия сохранена в банк" : saving ? "Сохраняем…" : "Сохранить копию в банк"}
          </Button>
        </div>
      )}
      {item.material && (
        <>
          {item.material.description && <p>{item.material.description}</p>}
          <RichText value={item.material.text} />
          <SafeLinks links={item.material.links} />
          {learnerView &&
            item.material.file_ids
              .filter((id) => imageIds.has(id))
              .map((id) => (
                <WorkImage key={id} workId={workId} itemId={item.id} fileId={id} cardId={cardId} />
              ))}
        </>
      )}
      {item.test && (
        <>
          {submission && activeIndex === undefined && (
            <p className="text-sm font-bold">Тест сдан</p>
          )}
          <ol className="m-0 grid list-none gap-3 p-0">
            {ordered.map((question, index) => {
              if (activeIndex !== undefined && index !== activeIndex) return null;
              const answer = submission?.answers[question.id];
              const score = submission?.automatic_points[question.id];
              return (
                <li key={question.id} className="grid gap-1">
                  {activeIndex === undefined && (
                    <p className="text-sm font-bold">Вопрос {index + 1}</p>
                  )}
                  {learnerView ? (
                    <LearnerPrompt question={question} />
                  ) : (
                    <RichText value={question.text} />
                  )}
                  <SafeLinks links={question.links} />
                  {question.file_ids
                    .filter((id) => imageIds.has(id))
                    .map((id) => (
                      <WorkImage
                        key={id}
                        workId={workId}
                        itemId={item.id}
                        fileId={id}
                        cardId={cardId}
                      />
                    ))}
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
                        {item.paper
                          ? "На приложенных страницах"
                          : typeof answer === "string"
                            ? answer
                            : answer?.map((option) => question.options[option]).join(", ") ||
                              "Пропущен"}
                      </p>
                      {score !== undefined && !renderFeedback && activeIndex === undefined && (
                        <p>Автопроверка {score}</p>
                      )}
                    </div>
                  )}
                  {renderFeedback?.(question, index)}
                </li>
              );
            })}
          </ol>
        </>
      )}
      {files
        .filter(
          (file) =>
            fileIds.has(file.id) &&
            (activeIndex === undefined || ordered[activeIndex]?.file_ids.includes(file.id)),
        )
        .map((file) => (
          <div key={file.id}>
            <Button type="button" onClick={() => void download(file)} icon={Download}>
              {learnerView && item.material ? "Скачать " : ""}
              {file.filename}
            </Button>
            {learnerView && item.material && cardId && file.media_type === "application/pdf" && (
              <MaterialPdf workId={workId} itemId={item.id} cardId={cardId} file={file} />
            )}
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
