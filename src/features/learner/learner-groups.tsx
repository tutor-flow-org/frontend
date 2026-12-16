import { groupsApi } from "../groups/api/groups";
import type { CabinetRole } from "../students/api/students";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { Button } from "../../shared/cabinet/ui/button";

export function LearnerGroups({ role, cardId }: { role: CabinetRole; cardId: string }) {
  const query = useSessionQuery(keys.learnerGroups(role, cardId), (signal) =>
    groupsApi.ownGroups(role, cardId, signal),
  );
  return (
    <section className="grid gap-3" aria-label="Мои группы">
      <h2 className="font-bold">Участие в группах</h2>
      {query.isPending && <p role="status">Загружаем группы…</p>}
      {query.isError && (
        <p role="alert">
          {describeError(query.error)}{" "}
          <Button onClick={() => void query.refetch()}>Повторить группы</Button>
        </p>
      )}
      {query.data?.length === 0 && <p>Участий в группах пока нет.</p>}
      {query.data?.map((group) => (
        <div key={group.group_id} className="rounded-xl border p-3">
          <h3 className="font-bold">{group.name}</h3>
          <p>
            {group.archived ? "Группа в архиве" : "Активная группа"} · Ваша цена:{" "}
            {group.price.amount} ₽
          </p>
        </div>
      ))}
      <p className="text-sm text-muted-foreground">
        Здесь показано только ваше участие. Сведения о других учениках не раскрываются.
      </p>
    </section>
  );
}
