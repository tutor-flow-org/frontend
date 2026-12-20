import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  FileUp,
  Library,
  PenLine,
  Sparkles,
} from "lucide-react";
import { teacherRoutes } from "@/config/routes";
import { lessonsApi } from "@/features/scheduling/api/lessons";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { useSession } from "@/shared/cabinet/session/session-context";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { addDays } from "@/shared/dates/dates";
import { zonedDayStart } from "@/shared/dates/zoned";
import { formatInstant } from "@/shared/dates/instant";
import { workContextHref } from "../works/work-context";
import styles from "../tasks.module.css";
import s from "../shelf.module.css";

const sources = [
  ["ai", Sparkles, "violet", "Составить с ИИ", "По вашим материалам и теме"],
  ["file", FileUp, "orange", "Из файла", "Извлечь условия из PDF или фото"],
  ["bank", Library, "teal", "Из банка", "Подобрать задания ЕГЭ"],
  ["manual", PenLine, "blue", "Вручную", "Написать своё условие"],
] as const;
export type Method = (typeof sources)[number][0];

export function NewWork({ choose, back }: { choose: (method: Method) => void; back: string }) {
  const { timezone } = useSession();
  const { today, instant } = useZonedNow(timezone);
  const from = zonedDayStart(addDays(today, -6), timezone);
  const to = zonedDayStart(addDays(today, 1), timezone);
  const lessons = useSessionQuery(keys.lessons(from, to), (signal) =>
    lessonsApi.list(from, to, signal),
  );
  const last = lessons.data
    ?.filter(
      (l) => l.status !== "cancelled" && l.status !== "no_show" && Date.parse(l.endsAt) <= instant,
    )
    .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))[0];
  return (
    <div className={styles.page}>
      <CabinetLink className={s.link} href={back}>
        <ArrowLeft size={16} />
        Задания
      </CabinetLink>
      <header className={styles.workspaceHeading}>
        <h1>Новая работа</h1>
      </header>
      <div className={s.methods}>
        {sources.map(([id, Icon, tone, title, subtitle]) => (
          <button type="button" key={id} onClick={() => choose(id)} className={s.method}>
            <span className={s.icon} data-tone={tone}>
              <Icon />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{subtitle}</small>
            </span>
            <ChevronRight className={s.arrow} />
          </button>
        ))}
      </div>
      {last && (
        <section className={s.recent}>
          <h2>Быстрый старт после урока</h2>
          <CabinetLink className={s.method} href={workContextHref({ lessonId: last.id })}>
            <span className={s.icon} data-tone="teal">
              <CalendarDays />
            </span>
            <span>
              <strong>
                {last.group?.name || last.participants?.[0]?.name || last.title || "Занятие"}
              </strong>
              <small>
                {formatInstant(last.startsAt, timezone)}
                {last.title && (last.group?.name || last.participants?.[0]?.name)
                  ? " · " + last.title
                  : ""}
              </small>
            </span>
            <span className={s.tag} data-tone="teal">
              К уроку
            </span>
          </CabinetLink>
        </section>
      )}
      <div className={s.foot}>
        <CabinetLink className={s.link} href={teacherRoutes.works}>
          Назначенные работы
          <ChevronRight size={16} />
        </CabinetLink>
      </div>
    </div>
  );
}
