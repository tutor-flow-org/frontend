import { useState } from "react";
import {
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  ListChecks,
  ScanLine,
  Users,
} from "lucide-react";
import { teacherRoutes } from "@/config/routes";
import { studentsApi } from "@/features/students/api/students";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { useSession } from "@/shared/cabinet/session/session-context";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { zonedParts } from "@/shared/dates/zoned";
import { addDays } from "@/shared/dates/dates";
import { formatInstantDate } from "@/shared/dates/instant";
import { worksApi, type TeacherWork } from "../../api/works";
import { link } from "../review/model";
import { batches, progressOf } from "./issued";
import s from "../shelf.module.css";

function Deadline({ due, today, zone }: { due: string | null; today: string; zone: string }) {
  if (!due) return <span>Без срока</span>;
  const { date, time } = zonedParts(due, zone);
  const label =
    date === today
      ? "Сегодня"
      : date === addDays(today, 1)
        ? "Завтра"
        : date === addDays(today, -1)
          ? "Вчера"
          : formatInstantDate(due, zone);
  return (
    <time dateTime={due}>
      {label}
      <small>до {time}</small>
    </time>
  );
}

function Row({
  batch,
  names,
  index,
  today,
  zone,
  now,
}: {
  batch: TeacherWork[];
  names: Map<string, string>;
  index: number;
  today: string;
  zone: string;
  now: number;
}) {
  const [expanded, toggle] = useState(false);
  const work = batch[0]!;
  const { kind, done, status, tone, review } = progressOf(batch, now);
  const group = batch.length > 1;
  const Icon =
    kind === "Материал" ? FileText : kind === "На бумаге" ? ScanLine : group ? Users : ListChecks;
  const recipient = batch.map((w) => names.get(w.card_id) ?? "Ученик");
  const owner =
    recipient.length > 2
      ? recipient.slice(0, 2).join(", ") + " и ещё " + (recipient.length - 2)
      : recipient.join(", ");
  const content = (
    <>
      <span className={s.subject}>
        <span
          className={s.icon}
          data-tone={["blue", "violet", "teal", "orange", "green"][index % 5]}
        >
          <Icon aria-hidden="true" />
        </span>
        <span>
          <strong>{work.title}</strong>
          <small>
            {owner} ({kind})
          </small>
        </span>
      </span>
      <Deadline due={work.due_at} today={today} zone={zone} />
      <span className={s.progress}>
        {kind === "Материал" ? (
          "Без сдачи"
        ) : (
          <>
            <span>
              <span className="sr-only">Сдано </span>
              {done} из {batch.length}
            </span>
            <span className={s.track}>
              <span
                data-complete={done === batch.length}
                style={{ width: (100 * done) / batch.length + "%" }}
              />
            </span>
          </>
        )}
      </span>
      <span className={s.tag} data-tone={tone}>
        {status}
      </span>
      <ChevronRight className={s.arrow} aria-hidden="true" />
    </>
  );
  if (!group)
    return (
      <CabinetLink
        className={s.row}
        href={
          review
            ? link(work.id, review)
            : teacherRoutes.works + "?work=" + encodeURIComponent(work.id)
        }
      >
        {content}
      </CabinetLink>
    );
  return (
    <>
      <button
        className={s.row}
        type="button"
        aria-expanded={expanded}
        onClick={() => toggle(!expanded)}
      >
        {content}
      </button>
      {expanded && (
        <ul className={s.children}>
          {batch.map((w) => (
            <li key={w.id}>
              <Row batch={[w]} names={names} index={index} today={today} zone={zone} now={now} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function IssuedWorks({ query }: { query: string }) {
  const { timezone } = useSession();
  const { instant, today } = useZonedNow(timezone);
  const works = useSessionQuery(keys.workList(), (signal) => worksApi.list({}, signal));
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  if (works.error || cards.error)
    return (
      <div role="alert">
        Не удалось загрузить историю.{" "}
        <Button
          onClick={() => {
            void works.refetch();
            void cards.refetch();
          }}
        >
          Повторить
        </Button>
      </div>
    );
  if (!works.data || !cards.data) return <p role="status">Загружаем работы…</p>;
  const names = new Map(cards.data.map((c) => [c.id, c.name]));
  const term = query.trim().toLocaleLowerCase("ru");
  const all = batches(works.data);
  const pending = all.reduce((total, batch) => total + progressOf(batch, instant).pending, 0);
  const rows = all.filter((batch) =>
    batch.some((w) =>
      [w.title, names.get(w.card_id)].join(" ").toLocaleLowerCase("ru").includes(term),
    ),
  );
  return (
    <section className={s.section} aria-label="Выданные работы">
      <div className={s.line}>
        <h2>Последние работы</h2>
        <CabinetLink className={s.link} href={teacherRoutes.review}>
          <ClipboardCheck size={17} />
          На проверке ({pending})
        </CabinetLink>
      </div>
      {!rows.length ? (
        <div className={s.empty}>
          <ClipboardList className="text-primary" aria-hidden="true" />
          <strong>{term ? "Совпадений нет" : "Выданных работ пока нет"}</strong>
          {!term && (
            <CabinetLink className={s.link} href={teacherRoutes.tasksBank}>
              Собрать из банка заданий
            </CabinetLink>
          )}
        </div>
      ) : (
        <div className={s.shelf}>
          <div className={s.columns} aria-hidden="true">
            <span>Работа и получатели</span>
            <span>Срок сдачи</span>
            <span>Сдано</span>
            <span>Статус</span>
          </div>
          <ul>
            {rows.map((batch, index) => (
              <li key={batch[0]!.id}>
                <Row
                  batch={batch}
                  index={index}
                  names={names}
                  now={instant}
                  today={today}
                  zone={timezone}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
