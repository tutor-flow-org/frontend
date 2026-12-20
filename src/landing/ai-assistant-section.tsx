import { Fragment } from "react";
import { landingRedesign } from "../content/landing-redesign.ru";
import styles from "./ai-assistant-section.module.css";

const text = landingRedesign.ai;
const accents = [styles["ai-sky"], styles["ai-mint"], styles["ai-lilac"], styles["ai-lime"]];
const assets = "/landing/assets/ai-assistant";

function GlassTile({ name }: { name: "stars" | "checklist" }) {
  const path = `${assets}/glass/${name}`;
  return (
    <picture className={styles[name]}>
      <source type="image/webp" srcSet={`${path}.webp`} />
      <img width="887" height="887" src={`${path}.png`} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}

function AssistantScene() {
  return (
    <div className={styles.art} data-motion="float" aria-hidden="true">
      <img className={styles.aura} src={`${assets}/decor/aura.svg`} alt="" loading="lazy" />
      <img className={styles.orbit} src={`${assets}/decor/orbit-back.svg`} alt="" loading="lazy" />
      <GlassTile name="stars" />
      <img className={styles.orbit} src={`${assets}/decor/orbit-front.svg`} alt="" loading="lazy" />
      <img className={styles.rays} src={`${assets}/decor/rays.svg`} alt="" loading="lazy" />
      {(["select", "review", "draft"] as const).map((name) => (
        <img
          key={name}
          className={`${styles.chip} ${styles[name]}`}
          src={`${assets}/chips/${name}.svg`}
          alt=""
          loading="lazy"
        />
      ))}
    </div>
  );
}

export function AiAssistantSection() {
  return (
    <section id="ai" className={styles.section} aria-labelledby="ai-title">
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.copy}>
            <h2 id="ai-title" data-motion="enter">
              {text.titleLines[0]} <span>{text.titleLines[1]}</span>
            </h2>
            <p className={styles["tutor-ai-lead"]}>
              {text.description.map(([accent, rest], index) => (
                <Fragment key={accent}>
                  <strong className={accents[index]}>{accent}</strong>
                  {rest}
                </Fragment>
              ))}
            </p>
          </div>
          <AssistantScene />
        </div>
        <ol className={styles.steps} data-motion="enter">
          {text.steps.map(({ title, detail }, index) => (
            <li key={title}>
              <span aria-hidden="true">{index + 1}</span>
              <strong>{title}</strong>
              {detail}
            </li>
          ))}
        </ol>
        <figure className={styles.demo} data-motion="enter">
          <div className={styles.window}>
            <img
              src={`${assets}/assistant-screen.svg`}
              width="900"
              height="550"
              alt={text.screenAlt}
              loading="lazy"
              decoding="async"
            />
            <img
              className={styles.pointer}
              src={`${assets}/decor/pointer.svg`}
              alt=""
              loading="lazy"
            />
          </div>
          <GlassTile name="checklist" />
        </figure>
      </div>
    </section>
  );
}
