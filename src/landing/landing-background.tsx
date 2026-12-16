import { useId } from "react";
import styles from "./landing-background.module.css";

type Tone =
  | "about"
  | "schedule"
  | "tasks"
  | "finance"
  | "ai"
  | "pricing"
  | "demo"
  | "reviews"
  | "registration"
  | "faq";
type Props = {
  variant?: "page" | "section" | "hero" | "hero-scene" | "front-wave";
  tone?: Tone;
  className?: string;
};

/** Decorative layers share one palette; they never participate in layout or input. */
export function LandingBackground({ variant = "section", tone = "about", className = "" }: Props) {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  if (variant === "section")
    return (
      <div
        className={`${styles.atmosphere} ${className}`}
        data-landing-background="section"
        data-tone={tone}
        aria-hidden="true"
      />
    );
  if (variant === "hero")
    return (
      <div
        className={`${styles.hero} ${className}`}
        data-landing-background="hero"
        aria-hidden="true"
      />
    );
  if (variant === "front-wave")
    return (
      <svg
        className={`${styles.frontWave} ${className}`}
        data-landing-background="front-wave"
        viewBox="0 0 1600 450"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={`${id}-front`} x1="0" y1="0" x2=".8" y2="1">
            <stop stopColor="var(--landing-bg-lavender)" />
            <stop offset=".35" stopColor="var(--landing-bg-white)" />
            <stop offset=".7" stopColor="var(--landing-bg-base)" />
            <stop offset="1" stopColor="var(--landing-bg-turquoise)" stopOpacity=".3" />
          </linearGradient>
          <linearGradient id={`${id}-edge`}>
            <stop stopColor="var(--landing-bg-white)" stopOpacity=".15" />
            <stop offset=".55" stopColor="var(--landing-bg-white)" stopOpacity=".9" />
            <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity=".3" />
          </linearGradient>
        </defs>
        <path d="M-30 112C215 20 324 82 564 124S1085 172 1630 24V450H-30Z" fill={paint("front")} />
        <path
          d="M-30 112C215 20 324 82 564 124S1085 172 1630 24"
          fill="none"
          stroke={paint("edge")}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  if (variant === "hero-scene")
    return (
      <div
        className={`${styles.scene} ${className}`}
        data-landing-background="hero-scene"
        aria-hidden="true"
      >
        <svg viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid meet" focusable="false">
          <defs>
            <radialGradient id={`${id}-light`} cx="50%" cy="50%" r="50%">
              <stop stopColor="var(--landing-bg-white)" stopOpacity=".95" />
              <stop offset=".42" stopColor="var(--landing-bg-pastel-blue)" stopOpacity=".65" />
              <stop offset="1" stopColor="var(--landing-bg-blue)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2=".9">
              <stop stopColor="var(--landing-bg-blue)" stopOpacity=".3" />
              <stop offset=".45" stopColor="var(--landing-bg-pastel-blue)" stopOpacity=".62" />
              <stop offset=".75" stopColor="var(--landing-bg-turquoise)" stopOpacity=".6" />
              <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity=".15" />
            </linearGradient>
            <linearGradient id={`${id}-glass-back`} x1="1" y1="0" x2="0" y2="1">
              <stop stopColor="var(--landing-bg-lavender)" stopOpacity=".35" />
              <stop offset=".5" stopColor="var(--landing-bg-blue)" stopOpacity=".55" />
              <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity=".05" />
            </linearGradient>
          </defs>
          <ellipse cx="520" cy="350" rx="490" ry="350" fill={paint("light")} />
          <path
            className={styles.secondaryGlass}
            d="M182 210C260 64 491 65 654 104S945 164 949 326C954 511 777 691 572 703S173 587 137 429C117 344 138 291 182 210Z"
            fill={paint("glass-back")}
          />
          <path
            d="M104 350C153 216 377 252 514 158S758 43 882 201C1001 354 862 425 872 543S719 746 509 710C299 675 31 547 104 350Z"
            fill={paint("glass")}
            stroke="var(--landing-bg-white)"
            strokeOpacity=".6"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M213 273C345 275 448 224 532 170S735 93 832 179"
            fill="none"
            stroke="var(--landing-bg-white)"
            strokeOpacity=".55"
            strokeWidth="1.3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    );
  return (
    <div
      className={`${styles.page} ${className}`}
      data-landing-background="page"
      aria-hidden="true"
    >
      <svg
        className={styles.waves}
        viewBox="0 0 1600 1400"
        preserveAspectRatio="none"
        focusable="false"
      >
        <defs>
          <linearGradient id={`${id}-air`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--landing-bg-white)" stopOpacity="0" />
            <stop offset=".4" stopColor="var(--landing-bg-blue)" stopOpacity=".22" />
            <stop offset=".7" stopColor="var(--landing-bg-turquoise)" stopOpacity=".18" />
            <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-silk`} x1="1" y1="0" x2="0" y2="1">
            <stop stopColor="var(--landing-bg-lavender)" stopOpacity="0" />
            <stop offset=".45" stopColor="var(--landing-bg-white)" stopOpacity=".55" />
            <stop offset=".8" stopColor="var(--landing-bg-pastel-blue)" stopOpacity=".2" />
            <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}-mint`} cx="80%" cy="55%" r="80%">
            <stop stopColor="var(--landing-bg-mint)" stopOpacity=".3" />
            <stop offset=".6" stopColor="var(--landing-bg-turquoise)" stopOpacity=".2" />
            <stop offset="1" stopColor="var(--landing-bg-white)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path
          d="M-80 226C310 139 366 394 824 302S1387 212 1680 256L1680 346C1232 269 1156 468 688 384S122 295-80 339Z"
          fill={paint("air")}
        />
        <path
          className={styles.quietWave}
          d="M-80 591C279 716 620 502 1014 609S1428 762 1680 676L1680 827C1337 861 1053 682 742 701S219 824-80 718Z"
          fill={paint("silk")}
        />
        <path
          className={styles.quietWave}
          d="M-80 1090C183 981 485 1161 904 1065S1398 967 1680 1056L1680 1197C1309 1118 1034 1221 733 1181S175 1058-80 1209Z"
          fill={paint("mint")}
        />
        <path
          d="M-80 226C310 139 366 394 824 302S1387 212 1680 256"
          fill="none"
          stroke="var(--landing-bg-white)"
          strokeOpacity=".55"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <path
          className={styles.quietWave}
          d="M-80 591C279 716 620 502 1014 609S1428 762 1680 676"
          fill="none"
          stroke="var(--landing-bg-white)"
          strokeOpacity=".65"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
