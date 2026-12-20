import { Wallet } from "lucide-react";
import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { Button } from "../../../shared/cabinet/ui/button";
import { describeError } from "../../../shared/api/client";
import { keys } from "../../../shared/api/query-keys";
import { useSessionQuery } from "../../../shared/api/query";
import type { LiveLesson } from "../../scheduling/api/lessons";
import { lessonPayments } from "../api/lesson-payments";
import { PaymentEntry } from "./payment-entry";

function PaymentList({ lessonId, timezone }: { lessonId: string; timezone: string }) {
  const balances = useSessionQuery(keys.lessonBalances(lessonId), (signal) =>
    lessonPayments.lessonBalances(lessonId, signal),
  );
  const payments = useSessionQuery(keys.lessonPayments(lessonId), (signal) =>
    lessonPayments.forLesson(lessonId, signal),
  );
  const failure = balances.error ?? payments.error;
  if (failure) {
    return (
      <div role="alert" className="grid gap-2">
        <p>{describeError(failure)}</p>
        <div>
          <Button
            onClick={() => {
              void balances.refetch();
              void payments.refetch();
            }}
          >
            Повторить
          </Button>
        </div>
      </div>
    );
  }
  if (!balances.data || !payments.data) return <p role="status">Загружаем оплаты…</p>;

  return (
    <>
      {balances.data.length > 0 ? (
        <ul className="m-0 grid list-none gap-2 p-0" aria-label="Остаток по участникам">
          {balances.data.map((balance) => (
            <PaymentEntry key={balance.card_id} entry={{ balance }} timezone={timezone} compact />
          ))}
        </ul>
      ) : (
        <p>Начислений по уроку нет.</p>
      )}
      {payments.data.length > 0 && (
        <div className="grid gap-2">
          <h3 className="font-bold">История поступлений</h3>
          <ul className="m-0 grid list-none gap-2 p-0">
            {[...payments.data]
              .sort((a, b) => (b.received_on ?? "").localeCompare(a.received_on ?? ""))
              .map((payment) => (
                <PaymentEntry key={payment.id} entry={{ payment }} timezone={timezone} compact />
              ))}
          </ul>
        </div>
      )}
    </>
  );
}

export function LessonPayments({ lesson, timezone }: { lesson: LiveLesson; timezone: string }) {
  return (
    <CabinetDetails
      key={lesson.status}
      title={
        <>
          <Wallet size={18} aria-hidden="true" />
          Оплаты за урок
        </>
      }
      initiallyOpen={lesson.status === "completed"}
    >
      <PaymentList lessonId={lesson.id} timezone={timezone} />
    </CabinetDetails>
  );
}
