import { useId } from "react";
import { answerHint, formatError } from "./russian";
import styles from "./study.module.css";
export function ShortAnswer({
  number,
  value,
  onChange,
  readOnly = false,
  label,
}: {
  number?: number | null;
  value: string;
  onChange: (text: string) => void;
  readOnly?: boolean;
  label?: string;
}) {
  const id = useId();
  const digits = number === 4 || number === 17;
  const error = !readOnly && formatError(number, value);
  const hint = error || answerHint(number);
  return (
    <div className={styles.entry}>
      <label htmlFor={id}>Ответ</label>
      <input
        id={id}
        type="text"
        inputMode={digits ? "numeric" : "text"}
        aria-label={label}
        placeholder={digits ? "Введите цифры" : number === 5 ? "Введите слово" : "Введите ответ"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={4000}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        readOnly={readOnly}
        aria-invalid={!!error}
        aria-describedby={hint ? id + "-hint" : undefined}
      />
      {hint && (
        <small id={id + "-hint"} role={error ? "alert" : undefined}>
          {hint}
        </small>
      )}
    </div>
  );
}
