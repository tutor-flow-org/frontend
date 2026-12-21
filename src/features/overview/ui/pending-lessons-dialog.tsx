import { useId } from "react";
import { ChevronRight } from "lucide-react";
import { cabinet } from "@/shared/cabinet/content/cabinet.ru";
import { StatusPanel } from "@/shared/cabinet/ui/status-panel";
import { addDays } from "@/shared/dates/dates";
import { Button } from "@/shared/ui/kit/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/kit/dialog";
import { Input } from "@/shared/ui/kit/input";

type Props = {
  total: number;
  today: string;
  defaultFrom: string;
  since: string | null;
  onSinceChange: (day: string | null) => void;
  items?: { id: string; title: string; note: string }[];
  failed: boolean;
  onRetry: () => void;
  onSelect: (id: string) => void;
};

export function PendingLessonsDialog({
  total,
  today,
  defaultFrom,
  since,
  onSinceChange,
  items,
  failed,
  onRetry,
  onSelect,
}: Props) {
  const dateId = useId();
  const earliest = addDays(today, -61);
  return (
    <Dialog open={since !== null} onOpenChange={(open) => onSinceChange(open ? defaultFrom : null)}>
      {total > cabinet.teacher.overview.attention.maxItems && (
        <DialogTrigger asChild>
          <Button variant="secondary" className="mt-3 w-full rounded-full text-primary">
            Показать все
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        className="gap-4 rounded-3xl bg-card p-5 text-foreground sm:p-6"
        overlayClassName="bg-foreground/15"
      >
        <div className="grid gap-1 pr-7">
          <DialogTitle className="text-xl font-black">Занятия без отметки</DialogTitle>
          <DialogDescription>Выберите урок, чтобы отметить его результат.</DialogDescription>
        </div>
        <label
          htmlFor={dateId}
          className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold"
        >
          Показывать с даты
          <Input
            id={dateId}
            type="date"
            className="w-auto max-w-full rounded-xl"
            value={since ?? defaultFrom}
            min={earliest}
            max={today}
            onChange={(event) => {
              const day = event.target.value;
              if (day >= earliest && day <= today) onSinceChange(day);
            }}
          />
        </label>
        {failed ? (
          <StatusPanel
            tone="error"
            title="Не удалось загрузить занятия"
            action={<Button onClick={onRetry}>Повторить</Button>}
          />
        ) : !items ? (
          <StatusPanel tone="loading" title="Загружаем занятия…" />
        ) : items.length === 0 ? (
          <StatusPanel title="За этот период нет занятий без отметки" />
        ) : (
          <div className="grid min-w-0 gap-2">
            <p role="status" className="m-0 text-sm font-bold text-muted-foreground">
              Без отметки: {items.length}
            </p>
            <ul className="m-0 grid max-h-[50dvh] min-w-0 list-none divide-y overflow-y-auto overscroll-contain p-0">
              {items.map((item) => (
                <li key={item.id} className="min-w-0">
                  <Button
                    variant="ghost"
                    className="h-auto w-full justify-between rounded-xl px-2 py-3 text-left whitespace-normal text-foreground"
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="grid min-w-0 gap-1 [overflow-wrap:anywhere]">
                      <b>{item.title}</b>
                      <span className="text-sm font-medium text-muted-foreground">{item.note}</span>
                    </span>
                    <ChevronRight className="text-primary" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
