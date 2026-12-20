import type { LiveLesson } from "../../scheduling/api/lessons";
import { Input } from "@/shared/ui/kit/input";
import { rubPrice } from "@/shared/money/rubles";
import { cents, rub } from "../model/income";
import styles from "./ledger.module.css";

export type Part = NonNullable<LiveLesson["participants"]>[number];
export type Draft = { mode: "paid" | "partial" | "later"; amount: string; date: string };
export function completionAmount(person: Part, draft: Draft) {
  if (draft.mode === "later") return "0.00";
  if (draft.mode === "paid") return person.price.amount;
  const value = rubPrice(draft.amount);
  if (!value || cents(value.amount) <= 0 || cents(value.amount) >= cents(person.price.amount))
    return null;
  return value.amount;
}
export function CompletionPaymentFields({
  person,
  draft,
  today,
  onChange,
}: {
  person: Part;
  draft: Draft;
  today: string;
  onChange: (draft: Draft) => void;
}) {
  const amount = completionAmount(person, draft);
  return (
    <fieldset className={styles.settlement}>
      <legend>
        Оплата урока ({person.name}), {rub(cents(person.price.amount))}
      </legend>
      <div className={styles.switch}>
        {(["paid", "later", "partial"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={draft.mode === mode}
            onClick={() => onChange({ ...draft, mode })}
          >
            {mode === "paid" ? "Оплачено" : mode === "later" ? "Пока нет" : "Частично"}
          </button>
        ))}
      </div>
      {draft.mode === "partial" && (
        <label htmlFor={"amount-" + person.card_id}>
          Получено, ₽
          <Input
            id={"amount-" + person.card_id}
            inputMode="decimal"
            value={draft.amount}
            required
            maxLength={13}
            aria-invalid={!amount}
            onChange={(event) => onChange({ ...draft, amount: event.target.value })}
          />
        </label>
      )}
      {draft.mode !== "later" && (
        <label htmlFor={"date-" + person.card_id}>
          Дата поступления
          <Input
            id={"date-" + person.card_id}
            type="date"
            required
            max={today}
            value={draft.date}
            onChange={(event) => onChange({ ...draft, date: event.target.value })}
          />
        </label>
      )}
      {amount ? (
        <small>Останется к оплате {rub(cents(person.price.amount) - cents(amount))}</small>
      ) : (
        <small role="alert">Укажите сумму больше нуля и меньше стоимости урока.</small>
      )}
    </fieldset>
  );
}
