import { ArrowRight } from "lucide-react";
import ui from "./trainer/trainer.module.css";
import { learnText } from "./learn/learn.ru";
const text = learnText.trainer;

export function TrainerHero({
  canStart,
  onStart,
  emptyNote,
}: {
  canStart: boolean;
  onStart?: () => void;
  emptyNote: string;
}) {
  return (
    <>
      <div className={ui.heroCopy}>
        <h2>{text.heroTitle}</h2>
        <p>{text.heroNote}</p>
        <button type="button" className={ui.primary} disabled={!canStart} onClick={onStart}>
          {text.start}
          <ArrowRight size={20} aria-hidden="true" />
        </button>
        {!canStart && (
          <p className={ui.empty} role="status">
            {emptyNote}
          </p>
        )}
      </div>
      <picture className={ui.art}>
        <source
          srcSet="/student-trainer/target-600.webp 600w, /student-trainer/target.webp 1200w"
          sizes="(max-width: 600px) 240px, (max-width: 1200px) 320px, 440px"
          type="image/webp"
        />
        <img src="/student-trainer/target.webp" width="1200" height="675" alt="" decoding="async" />
      </picture>
    </>
  );
}
