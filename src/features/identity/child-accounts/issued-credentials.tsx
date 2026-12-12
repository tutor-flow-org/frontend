import { useState } from "react";
import { Button } from "../../../shared/cabinet/ui/button";
import type { ChildCredentials } from "./api";

export function IssuedCredentials({
  value,
  onDismiss,
}: {
  value: ChildCredentials;
  onDismiss: () => void;
}) {
  const [reveal, setReveal] = useState(false);
  return (
    <section
      aria-label="Данные детского входа"
      className="grid min-w-0 gap-3 rounded-2xl border border-primary/30 bg-secondary p-4"
    >
      <h3 className="m-0 text-lg font-bold">Передайте ребёнку данные для входа</h3>
      <p className="m-0 text-sm text-muted-foreground">
        Пароль показан только сейчас. После закрытия его можно будет заменить новым.
      </p>
      <label className="grid gap-1 text-sm font-bold">
        Логин ребёнка
        <input
          className="min-w-0 rounded-xl border bg-card p-2 font-normal"
          readOnly
          value={value.login}
          autoComplete="off"
        />
      </label>
      <label className="grid gap-1 text-sm font-bold">
        Пароль ребёнка
        <input
          className="min-w-0 rounded-xl border bg-card p-2 font-normal"
          type={reveal ? "text" : "password"}
          readOnly
          value={value.password}
          autoComplete="off"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          className="h-auto min-h-9 max-w-full whitespace-normal text-center"
          type="button"
          onClick={() => setReveal(!reveal)}
        >
          {reveal ? "Скрыть пароль" : "Показать пароль"}
        </Button>
        <Button
          className="h-auto min-h-9 max-w-full whitespace-normal text-center"
          type="button"
          variant="primary"
          onClick={onDismiss}
        >
          Я сохранил данные
        </Button>
      </div>
    </section>
  );
}
