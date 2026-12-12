import { profilesApi } from "../../../students/api/profiles-api";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { Input } from "@/shared/ui/kit/input";

export type ParticipantDraft = { profileId: string; price: string };

export function LessonParticipant({
  cardId,
  name,
  value,
  defaultPrice,
  onChange,
}: {
  cardId: string;
  name: string;
  value: ParticipantDraft;
  defaultPrice: string | null;
  onChange: (value: ParticipantDraft) => void;
}) {
  const query = useSessionQuery(keys.cardProfiles(cardId), (signal) =>
    profilesApi.list(cardId, signal),
  );
  return (
    <div className="mt-3 grid gap-3 rounded-xl border bg-card p-3">
      <label className="grid gap-1 text-sm font-bold">
        Учебный профиль: {name}
        <select
          className="w-full rounded-xl border bg-card p-2 text-sm"
          value={value.profileId}
          onChange={(event) => {
            const profile = query.data?.find((item) => item.id === event.target.value);
            onChange({ profileId: event.target.value, price: profile?.price.amount ?? "" });
          }}
        >
          <option value="">Без профиля</option>
          {(query.data ?? []).map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.subject || "Профиль"} · {profile.price.amount} ₽
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-bold">
        Стоимость для {name}, ₽
        <Input
          inputMode="decimal"
          value={value.price}
          placeholder={defaultPrice ?? "Укажите стоимость"}
          onChange={(event) => onChange({ ...value, price: event.target.value })}
        />
        <span className="text-xs font-normal text-muted-foreground">
          {defaultPrice
            ? `Без переопределения — ${defaultPrice} ₽ за занятие`
            : "Укажите сумму; 0 — бесплатное занятие"}
        </span>
      </label>
      {query.isPending && (
        <p role="status" className="text-sm">
          Загрузка профилей…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm">
          {describeError(query.error)}{" "}
          <Button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>
            Повторить загрузку профилей
          </Button>
        </p>
      )}
    </div>
  );
}
