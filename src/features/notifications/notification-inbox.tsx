import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { Button } from "../../shared/cabinet/ui/button";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { useSession } from "../../shared/cabinet/session/session-context";
import { keys } from "../../shared/api/query-keys";
import { useSessionQuery } from "../../shared/api/query";
import { api, describeError, readResponse } from "../../shared/api/client";
import { type Schema } from "../../shared/api/schema";
import { parentRoutes, routes, studentRoutes, teacherRoutes } from "../../config/routes";
import { formatLongDay } from "../../shared/dates/dates";
import { zonedParts } from "../../shared/dates/zoned";

type Notification = Schema<"Notification">;
type Role = "teacher" | "student" | "adult";

const labels: Record<Notification["kind"], string> = {
  lesson_reminder: "Напоминание об уроке",
  lesson_rescheduled: "Урок перенесён",
  lesson_cancelled: "Урок отменён",
  work_assigned: "Новая работа",
  result_published: "Опубликован результат",
};

function target(item: Notification, role: Role, timezone: string) {
  if (role === "adult" && item.kind === "work_assigned" && item.card_id)
    return {
      href: `${routes.parentCabinet}?${new URLSearchParams({ card: item.card_id })}`,
      label: "Открыть карточку",
    };
  if (item.work_id && item.card_id)
    return {
      href: `${role === "adult" ? routes.parentCabinet : studentRoutes.home}?${new URLSearchParams({ card: item.card_id, work: item.work_id })}`,
      label:
        role === "adult" || item.kind === "result_published"
          ? "Открыть результат"
          : "Открыть работу",
    };
  if (!item.lesson_id || !item.starts_at || item.kind === "lesson_cancelled") return null;
  if (role === "teacher") {
    const { date } = zonedParts(item.starts_at, timezone);
    return {
      href: `${teacherRoutes.schedule}?${new URLSearchParams({ date, lesson: item.lesson_id })}`,
      label: "Открыть урок",
    };
  }
  if (!item.card_id) return null;
  return {
    href: `${role === "adult" ? parentRoutes.schedule : studentRoutes.schedule}?${new URLSearchParams({ card: item.card_id, lesson: item.lesson_id })}`,
    label: "Открыть урок",
  };
}

export function NotificationInbox({ cabinetRole: role }: { cabinetRole: Role }) {
  const { timezone } = useSession();
  const items = useSessionQuery(keys.notifications(role), (signal) =>
    readResponse(api.GET("/api/v1/me/notifications", { signal, params: { query: { role } } })),
  );
  return (
    <section
      className={
        role === "teacher"
          ? "grid w-full max-w-4xl gap-4"
          : "mx-auto grid w-full max-w-3xl gap-4 p-4 sm:p-7"
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-3xl font-black">Уведомления</h1>
        <Button disabled={items.isFetching} onClick={() => void items.refetch()}>
          Обновить
        </Button>
      </header>
      {items.isPending && <StatusPanel tone="loading" title="Загружаем уведомления…" />}
      {items.error && (
        <StatusPanel
          tone="error"
          title="Не удалось загрузить уведомления"
          text={describeError(items.error)}
        />
      )}
      {!items.error && items.data?.length === 0 && (
        <StatusPanel
          title="Уведомлений пока нет"
          text="Здесь появятся события по вашим урокам и работам."
        />
      )}
      {!items.error && items.data && items.data.length > 0 && (
        <ul className="m-0 grid list-none gap-2 p-0">
          {items.data.map((item) => {
            const start = item.starts_at ? zonedParts(item.starts_at, timezone) : null;
            const link = target(item, role, timezone);
            return (
              <li key={item.id} className="grid gap-1 rounded-2xl border bg-card p-4">
                <h2 className="m-0 text-lg font-bold">{labels[item.kind]}</h2>
                <p className="m-0 break-words">{item.title}</p>
                {start && item.starts_at && (
                  <p className="m-0 text-sm text-muted-foreground">
                    {item.kind === "lesson_rescheduled" ? "Новое время · " : ""}
                    <time dateTime={item.starts_at}>
                      {formatLongDay(start.date)} · {start.time}
                    </time>
                  </p>
                )}
                {link && (
                  <CabinetLink
                    href={link.href}
                    className="w-fit text-sm font-bold text-primary underline-offset-2 hover:underline"
                  >
                    {link.label}
                  </CabinetLink>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
