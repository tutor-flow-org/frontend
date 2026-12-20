import { BookOpen, ChevronRight, Link2, Pencil } from "lucide-react";
import { cabinet } from "@/shared/cabinet/content/cabinet.ru";
import { cardColor } from "@/shared/cabinet/model/card-color";
import { Avatar } from "@/shared/cabinet/ui/avatar";
import { formatSigned } from "@/shared/cabinet/model/format";
import { zonedParts } from "@/shared/dates/zoned";
import { formatLongDay } from "@/shared/dates/dates";
import { lessonColorStyle } from "../../../scheduling/ui/schedule-style";
import type { LiveLesson } from "../../../scheduling/api/lessons";
import type { TeacherCard } from "../../api/students";
import type { JournalRecord } from "../../model/live-journal";
import { initialsOf } from "../../model/new-student";
import { Mark } from "../students-journal";
import styles from "./directory.module.css";

const text = cabinet.teacher.live;
export function CardAvatar({ card, large }: { card: TeacherCard; large?: boolean }) {
  return (
    <Avatar
      initials={initialsOf(card.name)}
      color={cardColor(card.id)}
      muted={card.status === "archived"}
      large={large}
    />
  );
}

export type Summary = {
  row: JournalRecord;
  today: string;
  timezone: string;
  period: number;
  scheduleLoaded: boolean;
  worksLoaded: boolean;
};

function nextLabel({ row, today, timezone, scheduleLoaded }: Summary, compact: boolean) {
  if (!scheduleLoaded) return "—";
  if (!row.next) return compact ? "Нет уроков на 30 дней" : "В ближайшие 30 дней уроков нет";
  const { date, time } = zonedParts(row.next.startsAt, timezone);
  const day =
    date === today ? "Сегодня" : compact ? formatLongDay(date).split(", ")[1] : formatLongDay(date);
  return day + " · " + time;
}

type RowProps = { card: TeacherCard; summary: Summary };
export function StudentRow({
  card,
  summary,
  selected,
  onOpen,
}: { selected: boolean; onOpen: () => void } & RowProps) {
  return (
    <button
      type="button"
      className={styles.row}
      data-student-button={card.id}
      aria-label={text.openCard(card.name)}
      aria-current={selected || undefined}
      onClick={onOpen}
    >
      <CardAvatar card={card} />
      <span>
        <strong>{card.name}</strong>
        <small>{card.status === "archived" ? "В архиве" : nextLabel(summary, true)}</small>
      </span>
      <ChevronRight size={17} aria-hidden="true" />
    </button>
  );
}

const percent = (value: number | null) => (value === null ? "—" : value + "%");
export function StudentSummary({
  card,
  summary,
  onEdit,
  onLesson,
  onTasks,
  onConnect,
}: RowProps & {
  onEdit: () => void;
  onLesson: (lesson: LiveLesson) => void;
  onTasks: () => void;
  onConnect?: () => void;
}) {
  const { row, period, worksLoaded } = summary;
  const next = card.status === "active" ? row.next : null;
  return (
    <section className={styles.summary} aria-label="Обзор ученика">
      {card.status === "active" &&
        (next ? (
          <button
            type="button"
            className={styles.next}
            style={lessonColorStyle(row)}
            onClick={() => onLesson(next)}
          >
            <small>Ближайший урок</small>
            <strong>{nextLabel(summary, false)}</strong>
            <span>
              {next.title || "Урок"} · {next.durationMinutes} мин
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <p className={styles.empty}>{nextLabel(summary, false)}</p>
        ))}
      <dl className={styles.numbers}>
        <div>
          <dt>Посещаемость</dt>
          <dd>{percent(row.stats.attendance)}</dd>
        </div>
        <div>
          <dt>ДЗ в среднем</dt>
          <dd>{percent(row.stats.average)}</dd>
        </div>
        <div>
          <dt>Баланс</dt>
          <dd className={row.balance != null && row.balance < 0 ? "text-destructive" : undefined}>
            {row.balance === null ? "—" : formatSigned(row.balance)}
          </dd>
        </div>
      </dl>
      <small className={styles.hint}>
        Отметки и результаты за {period === 14 ? "14 дней" : "31 день"}. Баланс учитывает долги за
        всё время.
      </small>
      <button type="button" className={styles.strip} onClick={onTasks}>
        <BookOpen size={17} aria-hidden="true" />
        Последнее ДЗ
        <b>{row.latest ? <Mark lesson={row.latest} /> : worksLoaded ? "Нет заданий" : "—"}</b>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      {onConnect && (
        <button type="button" className={styles.strip} onClick={onConnect}>
          <Link2 size={17} aria-hidden="true" />
          Аккаунт<b>{card.hasStudentAccount ? "Подключён" : "Не подключён"}</b>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      <div className={styles.note}>
        <div>
          <b>Личная заметка</b>
          <button type="button" onClick={onEdit} aria-label="Изменить данные и заметку">
            <Pencil size={14} aria-hidden="true" />
            Изменить
          </button>
        </div>
        <p>{card.note || "Заметок пока нет."}</p>
      </div>
    </section>
  );
}
