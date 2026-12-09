import { useSessionQuery } from "../../../../shared/api/query";
import { useQueryClient } from "@tanstack/react-query";
import { apiContextEpoch } from "../../../../shared/api/client";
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
  const client = useQueryClient();
  const key = ["teacher", "students"] as const;
  const epoch = apiContextEpoch();
  const query = useSessionQuery(key, async (signal) => {
    const cards = await studentsApi.cards(signal);
    return {
      active: cards.filter((card) => card.status === "active"),
      archived: cards.filter((card) => card.status === "archived"),
    };
  });
  const state: State = query.data
    ? { kind: "ready", data: query.data }
    : query.isError
      ? { kind: "failed" }
      : { kind: "loading" };
  const reload = async () => {
    await query.refetch();
  };
  const update = (change: (data: TeacherStudents) => TeacherStudents) => {
    if (epoch !== apiContextEpoch()) return;
    client.setQueryData<TeacherStudents>(["session", epoch, ...key], (data) =>
      data ? change(data) : data,
    );
  };
  return { state, reload, retry: () => void reload(), update };
}
