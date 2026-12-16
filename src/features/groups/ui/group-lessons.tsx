import { useState } from "react";
import { groupsApi } from "../api/groups";
import { useSessionCache, useSessionQuery } from "../../../shared/api/query";
import { keys } from "../../../shared/api/query-keys";
import { describeError } from "../../../shared/api/client";
import { nowIn, zonedDayStart } from "../../../shared/dates/zoned";
import { addDays } from "../../../shared/dates/dates";
import { Button } from "../../../shared/cabinet/ui/button";
import { LessonSheet } from "../../scheduling/ui/teacher/lesson-sheet";
import { toLesson } from "../../scheduling/api/lessons";
import { whenLabel } from "../../scheduling/ui/teacher/lesson-panels";
import type { TeacherCard } from "../../students/api/students";

export function GroupLessons({
  id,
  timezone,
  cards,
}: {
  id: string;
  timezone: string;
  cards: TeacherCard[];
}) {
  const [date, setDate] = useState(() => nowIn(timezone).today);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cache = useSessionCache();
  const from = zonedDayStart(date, timezone),
    to = zonedDayStart(addDays(date, 14), timezone);
  const query = useSessionQuery(keys.groupLessons(id, from, to), (signal) =>
    groupsApi.lessons(id, from, to, signal),
  );
  const selected = query.data?.find((lesson) => lesson.id === selectedId);
  const lesson = selected ? toLesson(selected) : null;
  return (
    <section className="grid gap-3" aria-label="Занятия группы">
      <h3 className="font-bold">Занятия группы · две недели</h3>
      <label className="grid w-fit gap-1">
        Начиная с
        <input
          type="date"
          className="rounded-xl border bg-card p-2"
          value={date}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
        />
      </label>
      {query.isPending && <p role="status">Загружаем занятия группы…</p>}
      {query.isError && (
        <p role="alert">
          {describeError(query.error)}{" "}
          <Button onClick={() => void query.refetch()}>Повторить</Button>
        </p>
      )}
      {query.data?.length === 0 && <p>В этом периоде занятий группы нет.</p>}
      {query.data?.map((item) => (
        <Button
          className="h-auto min-h-10 max-w-full whitespace-normal text-left"
          key={item.id}
          onClick={() => setSelectedId(item.id)}
        >
          {whenLabel(item.starts_at, timezone)} · {item.title || item.subject || "Занятие"}
          {item.cancelled ? " · отменено" : ""}
        </Button>
      ))}
      <LessonSheet
        lesson={lesson}
        card={cards.find((card) => card.id === lesson?.cardId) ?? null}
        timeZone={timezone}
        onClose={() => setSelectedId(null)}
        onChanged={() => {
          void cache.invalidate(keys.schedule, keys.learner);
        }}
        onConflict={() => {
          void cache.invalidate(keys.schedule);
        }}
      />
    </section>
  );
}
