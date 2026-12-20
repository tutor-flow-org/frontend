import { useState } from "react";
import { Button } from "@/shared/cabinet/ui/button";
import { studyApi, agentError, type Suggestion } from "../../api/study";
import { agentLabel } from "../agent-label";
import type { Draft } from "./model";
import styles from "./review.module.css";

export function Suggestions({
  work,
  item,
  draft,
  change,
  allowed,
}: {
  work: string;
  item: string;
  draft: Draft;
  change: (patch: Partial<Draft>) => void;
  allowed: Map<string, { max: number; number: number }>;
}) {
  const [rows, set] = useState<Suggestion[]>([]);
  const [busy, asking] = useState(false);
  const [notice, show] = useState("");
  async function suggest() {
    asking(true);
    show("");
    try {
      const proposals = (await studyApi.suggestions(work, item)).filter(
        (r) =>
          allowed.has(r.question_id) &&
          Number.isInteger(r.points) &&
          r.points >= 0 &&
          r.points <= (allowed.get(r.question_id)?.max ?? 0),
      );
      set(proposals);
      if (!proposals.length) show("Нет предложений для ручной проверки.");
    } catch (reason) {
      show(agentError(reason));
    } finally {
      asking(false);
    }
  }
  function accept(entries: Suggestion[]) {
    const points = { ...draft.points },
      notes = { ...draft.notes },
      topics = { ...draft.topics };
    for (const entry of entries) {
      points[entry.question_id] = entry.points;
      notes[entry.question_id] = entry.comment;
      topics[entry.question_id] = entry.topic;
    }
    change({ points, notes, topics });
    set(rows.filter((row) => !entries.includes(row)));
  }
  return (
    <details className={styles.quick}>
      <summary>{agentLabel} · помощь с проверкой</summary>
      <Button loading={busy} onClick={() => void suggest()}>
        Предложить оценку
      </Button>
      {notice && <p role="status">{notice}</p>}
      {rows.map((r) => (
        <div key={r.question_id}>
          <b>
            Вопрос {allowed.get(r.question_id)?.number} · {r.points} б.{" "}
            {r.uncertain ? "· Требует внимания" : ""}
          </b>
          <p>
            {r.topic} · {r.comment}
          </p>
          <Button onClick={() => accept([r])}>Принять предложение</Button>
        </div>
      ))}
      {rows.length > 1 && <Button onClick={() => accept(rows)}>Принять все предложения</Button>}
    </details>
  );
}
