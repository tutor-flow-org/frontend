import { studentsApi } from "@/features/students/api/students";
import { worksApi } from "@/features/assignments/api/works";
import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";

/** Счётчики в меню используют общий запрос кабинета, не загружая данные повторно. */
export function useStudentWorkspace(enabled = true) {
  const cardsQuery = useSessionQuery(
    keys.learnerCards("student"),
    (signal) => studentsApi.myCards("student", signal),
    enabled,
  );
  const cardIds = (cardsQuery.data ?? []).map((card) => card.id);
  const worksQuery = useSessionQuery(
    keys.learnerWorks("student", cardIds),
    (signal) =>
      Promise.all(cardIds.map((id) => worksApi.studentList(id, signal))).then((pages) =>
        pages.flat(),
      ),
    enabled && !!cardsQuery.data,
  );
  return { cardsQuery, worksQuery };
}
