import { rubPrice } from "../../../shared/money/rubles";
import type { LearningProfile } from "../../students/api/profiles-api";

export type ParticipantDraft = { profileId: string | null; price: string };

export function lessonPricing(
  draft: ParticipantDraft,
  profiles: LearningProfile[],
  defaultPrice: string | null,
) {
  const profile =
    draft.profileId === null && profiles.length === 1
      ? profiles[0]
      : profiles.find((item) => item.id === draft.profileId);
  const needsProfileChoice = profiles.length > 1 && !profile && draft.profileId !== "";
  const inherited = profile?.price.amount ?? defaultPrice;
  const amount = rubPrice(draft.price.trim() ? draft.price : (inherited ?? ""))?.amount ?? null;
  return { profile, needsProfileChoice, inherited, amount };
}
