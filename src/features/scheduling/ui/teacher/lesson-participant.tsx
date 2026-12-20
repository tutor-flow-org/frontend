import type { LearningProfile } from "../../../students/api/profiles-api";
import { Input } from "@/shared/ui/kit/input";
import { lessonPricing, type ParticipantDraft } from "../../model/lesson-pricing";

export function LessonProfileSelect({
  profiles,
  profileId,
  onChange,
  ...accessibility
}: {
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  profiles: LearningProfile[];
  profileId: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <select
      {...accessibility}
      className="w-full rounded-xl border bg-card p-2 text-sm"
      value={profileId === "" ? "none" : (profileId ?? "")}
      onChange={(event) => onChange(event.target.value === "none" ? "" : event.target.value)}
    >
      <option value="" disabled>
        Выберите профиль
      </option>
      {profiles.map((profile) => (
        <option key={profile.id} value={profile.id}>
          {profile.subject || "Профиль"}
          {profiles.length > 1 && ` · ${profile.price.amount} ₽`}
        </option>
      ))}
      <option value="none">Без профиля</option>
    </select>
  );
}

export function LessonParticipant({
  name,
  value,
  profiles,
  pricing,
  onChange,
}: {
  name: string;
  value: ParticipantDraft;
  profiles: LearningProfile[];
  pricing: ReturnType<typeof lessonPricing>;
  onChange: (value: ParticipantDraft) => void;
}) {
  return (
    <div className="mt-3 grid gap-3 rounded-xl border bg-card p-3">
      {profiles.length > 0 && (
        <label className="grid gap-1 text-sm font-bold">
          Учебный профиль: {name}
          <LessonProfileSelect
            profileId={pricing.profile?.id ?? (value.profileId === "" ? "" : null)}
            profiles={profiles}
            onChange={(profileId) => onChange({ ...value, profileId })}
          />
        </label>
      )}
      <label className="grid gap-1 text-sm font-bold">
        Стоимость для {name}, ₽
        <Input
          inputMode="decimal"
          value={value.price}
          placeholder={pricing.needsProfileChoice ? "" : (pricing.inherited ?? "Укажите стоимость")}
          onChange={(event) => onChange({ ...value, price: event.target.value })}
        />
      </label>
    </div>
  );
}
