import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/shared/cabinet/ui/button";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
import styles from "./review.module.css";

const defaults = [
  "Проверь знак в ответе.",
  "Покажи промежуточные шаги.",
  "Верно, хороший ход решения!",
];
function load(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.every((v: unknown) => typeof v === "string")) return saved;
  } catch {
    return defaults;
  }
  return defaults;
}
export function QuickComments({ owner, insert }: { owner: string; insert: (s: string) => void }) {
  const key = "tutor.review.comments." + owner;
  const [values, set] = useState(() => load(key));
  const [text, edit] = useState("");
  const [error, fail] = useState("");
  function store(next: string[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      edit("");
      fail("");
    } catch {
      fail("Браузер не разрешил сохранить шаблоны.");
    }
  }
  return (
    <details className={styles.quick}>
      <summary>Быстрые комментарии</summary>
      <p>Шаблоны в этом браузере. Не добавляйте личные данные.</p>
      {values.map((v, i) => (
        <div className={styles.between} key={v}>
          <button type="button" className={styles.textButton} onClick={() => insert(v)}>
            {v}
          </button>
          <IconButton
            label={"Удалить шаблон " + (i + 1)}
            icon={Trash2}
            onClick={() => store(values.filter((t) => t !== v))}
          />
        </div>
      ))}
      <div className="flex items-center gap-2">
        <input
          aria-label="Новый шаблон"
          className={inputClass}
          placeholder="Новый шаблон"
          maxLength={300}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
        <Button
          icon={Plus}
          disabled={!text.trim() || values.includes(text.trim())}
          onClick={() => store([...values, text.trim()])}
        >
          Сохранить
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
