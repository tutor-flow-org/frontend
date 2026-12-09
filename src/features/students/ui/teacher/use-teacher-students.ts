import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { studentsApi, type TeacherCard } from "../../api/students";

export type TeacherStudents = { active: TeacherCard[]; archived: TeacherCard[] };

type State = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; data: TeacherStudents };

/** Карточку после правки, архива или возврата кладём в нужный список, не перезагружая всё. */
export function placeCard(data: TeacherStudents, card: TeacherCard): TeacherStudents {
  const active = data.active.filter((item) => item.id !== card.id);
  const archived = data.archived.filter((item) => item.id !== card.id);
  if (card.status === "active") active.unshift(card);
  else archived.unshift(card);
  return { ...data, active, archived };
}

export function useTeacherStudents() {
  const cache = useSessionCache();
  const query = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const split = (cards: TeacherCard[]): TeacherStudents => ({
    active: cards.filter((card) => card.status === "active"),
    archived: cards.filter((card) => card.status === "archived"),
  });
  const state: State = query.isError
    ? { kind: "failed" }
    : query.data
      ? { kind: "ready", data: split(query.data) }
      : { kind: "loading" };
  const reload = async () => {
    await query.refetch();
  };
  const update = async (change: (data: TeacherStudents) => TeacherStudents) => {
    await cache.set<TeacherCard[]>(keys.teacherCards, (cards) => {
      if (!cards) return cards;
      const next = change(split(cards));
      return [...next.active, ...next.archived];
    });
    // Cards are used by scheduling, groups and work assignment.
    await cache.invalidate(keys.teacherCards, keys.schedule, keys.groups, keys.works, keys.learner);
  };
  return { state, reload, retry: () => void reload(), update };
}
