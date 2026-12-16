import { useId } from "react";
import { Check } from "lucide-react";
import { LandingBackground } from "./landing-background";
import featureStyles from "./feature-scroll.module.css";
import styles from "./schedule-section.module.css";

type Props = {
  feature: {
    title: string;
    lines: readonly string[];
    description: string;
    points: readonly string[];
  };
};

export function ScheduleSection({ feature }: Props) {
  return (
    <article
      className={`${featureStyles.block} ${styles.block}`}
      data-feature="schedule"
      aria-labelledby="feature-schedule-title"
    >
      <LandingBackground tone="schedule" />
      <div className={featureStyles.copy}>
        <span className={featureStyles.accent} aria-hidden="true" />
        <h2 id="feature-schedule-title" className={featureStyles.title}>
          {feature.lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className={featureStyles.description}>{feature.description}</p>
        <ul className={featureStyles.points}>
          {feature.points.map((point) => (
            <li key={point}>
              <span className={featureStyles.check}>
                <Check aria-hidden="true" />
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
      <SchedulePreview />
    </article>
  );
}

/** Статичный пример недельного расписания без интерактивных элементов. */
function SchedulePreview() {
  const glowId = useId();
  return (
    <div className={styles.visual}>
      <svg className={styles.halo} viewBox="0 0 1000 720" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={glowId} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#c5e7ff" stopOpacity=".6" />
            <stop offset=".48" stopColor="#a7ddf8" stopOpacity=".8" />
            <stop offset="1" stopColor="#d5f9f4" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <path
          d="M50 263C132 93 237 173 362 133S610-13 782 68 988 241 958 455 752 693 513 660 16 674 29 471C32 409 23 319 50 263Z"
          fill={`url(#${glowId})`}
        />
      </svg>
      <img
        className={styles.accents}
        src="/landing/assets/schedule-section/schedule-accents.svg"
        width="760"
        height="490"
        alt=""
        aria-hidden="true"
      />
      <figure className={styles.frame}>
        <img
          className={styles.screen}
          src="/landing/assets/schedule-section/schedule-screen.webp"
          width="3840"
          height="2200"
          alt="Пример недельного расписания преподавателя"
          loading="lazy"
          decoding="async"
        />
      </figure>
      <img
        className={styles.calendar}
        src="/landing/assets/schedule-section/calendar-glass.webp"
        width="1254"
        height="1254"
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
