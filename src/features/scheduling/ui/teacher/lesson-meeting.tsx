import { useId, useState } from "react";
import { Input } from "@/shared/ui/kit/input";
import { Button } from "../../../../shared/cabinet/ui/button";
import { MAX_MEETING_URL_LENGTH, validMeetingUrl } from "../../model/meeting-url";

export function LessonMeeting({
  url,
  busy,
  onSave,
}: {
  url: string | null;
  busy: boolean;
  onSave: (url: string | null) => Promise<boolean>;
}) {
  const fieldId = useId();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(url ?? "");
  const [error, setError] = useState("");

  if (!editing) {
    return (
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => {
          setValue(url ?? "");
          setError("");
          setEditing(true);
        }}
      >
        {url ? "Изменить ссылку" : "Добавить ссылку"}
      </Button>
    );
  }

  return (
    <form
      className="mt-2 grid gap-2"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        const next = value.trim();
        if (next && !validMeetingUrl(next)) {
          setError("Укажите полную ссылку, начинающуюся с https:// или http://.");
          return;
        }
        if (await onSave(next || null)) setEditing(false);
      }}
    >
      <label htmlFor={fieldId} className="text-sm font-bold">
        Ссылка на встречу
      </label>
      <Input
        id={fieldId}
        type="url"
        maxLength={MAX_MEETING_URL_LENGTH}
        value={value}
        placeholder="https://"
        disabled={busy}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        onChange={(event) => {
          setValue(event.target.value);
          setError("");
        }}
      />
      {error && (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {url && (
        <p className="m-0 text-xs text-muted-foreground">Очистите поле, чтобы удалить ссылку.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={busy}>
          Сохранить ссылку
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => setEditing(false)}>
          Отмена
        </Button>
      </div>
    </form>
  );
}
