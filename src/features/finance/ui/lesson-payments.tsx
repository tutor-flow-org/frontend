import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { Button } from "../../../shared/cabinet/ui/button";
import { describeError } from "../../../shared/api/client";
import { keys } from "../../../shared/api/query-keys";
import { useSessionQuery } from "../../../shared/api/query";
import type { LiveLesson } from "../../scheduling/api/lessons";
import { lessonPayments } from "../api/lesson-payments";
import { PaymentEntry } from "./payment-entry";

function PaymentList({ lesson }: { lesson: LiveLesson }) {
  const query = useSessionQuery(keys.lessonPayments(lesson.id), (signal) =>
    lessonPayments.forLesson(lesson.id, signal),
  );
  if (query.isError) {
    return (
      <p role="alert">
        {describeError(query.error)} <Button onClick={() => void query.refetch()}>Повторить</Button>
      </p>
    );
  }
  if (!query.data) return <p role="status">Загружаем оплаты…</p>;

  const rows = new Map(
    (lesson.participants ?? []).map((part) => [
      part.card_id,
      { name: part.name, amount: undefined as string | undefined },
    ]),
  );
  for (const payment of query.data) {
    rows.set(payment.card_id, { name: payment.participant_name, amount: payment.received.amount });
  }
  return rows.size > 0 ? (
    <ul className="m-0 grid list-none gap-2 p-0">
      {[...rows].map(([cardId, row]) => (
        <PaymentEntry key={cardId} lessonId={lesson.id} cardId={cardId} {...row} />
      ))}
    </ul>
  ) : (
    <p>У занятия нет участников.</p>
  );
}

export function LessonPayments({ lesson }: { lesson: LiveLesson }) {
  return (
    <CabinetDetails title="Оплаты за урок">
      <PaymentList lesson={lesson} />
    </CabinetDetails>
  );
}
