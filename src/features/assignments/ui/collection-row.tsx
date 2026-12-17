import { TITLE_LIMIT } from "./limits";
import { useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { Collection } from "../api/assignments";
import { Button } from "../../../shared/cabinet/ui/button";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";

export function CollectionRow({
  value,
  busy,
  onOpen,
  onRename,
  onRemove,
}: {
  value: Collection;
  busy: boolean;
  onOpen: () => void;
  onRename: (title: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(value.title);
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);
  return (
    <li className="grid min-w-0 gap-3 rounded-xl bg-secondary/50 px-3 py-3">
      {editing ? (
        <form
          aria-label={`Название коллекции ${value.title}`}
          className="grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!busy && title.trim() && (await onRename(title.trim()))) setEditing(false);
          }}
        >
          <label className={labelClass}>
            Новое название коллекции
            <input
              ref={inputRef}
              className={inputClass}
              value={title}
              maxLength={TITLE_LIMIT}
              required
              disabled={busy}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" type="submit" disabled={busy || !title.trim()}>
              Сохранить название
            </Button>
            <Button type="button" disabled={busy} onClick={() => setEditing(false)}>
              Отмена
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <button
            className="min-w-0 break-words text-left text-sm font-bold text-foreground underline"
            disabled={busy}
            onClick={onOpen}
            type="button"
          >
            {value.title}
          </button>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              icon={Pencil}
              size="sm"
              disabled={busy}
              aria-label={`Переименовать коллекцию ${value.title}`}
              onClick={() => {
                setTitle(value.title);
                setEditing(true);
              }}
            >
              Изменить
            </Button>
            <Button
              type="button"
              icon={Trash2}
              size="sm"
              disabled={busy}
              aria-label={`Удалить коллекцию ${value.title}`}
              onClick={onRemove}
            >
              Удалить
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
