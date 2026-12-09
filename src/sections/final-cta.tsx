import { landing } from "../content/landing.ru";
import { SignupCta } from "../features/identity/signup/ui/signup-cta";
import { FINAL_CTA_ID } from "../features/identity/signup/ui/signup-start";
import { Object3D } from "../shared/decor/object3-d";
import { Scribble } from "../shared/decor/scribble";
import { Lines } from "../shared/ui/lines";
import styles from "./final-cta.module.css";

const text = landing.final;

export function FinalCta() {
  return (
    <section className={styles.final} aria-labelledby="final-title">
      <Object3D name="alarm" className={styles.alarm} />
      <Object3D name="coin" className={styles.coin} />
      <Scribble variant="loop" className={styles.loop} />
      <h2 id="final-title" className={styles.title}>
        <span className={styles.hash} aria-hidden="true">
          {text.hash}
        </span>
        <Lines lines={text.titleLines} />
      </h2>
      <SignupCta id={FINAL_CTA_ID} place="final" label={text.cta} className={styles.cta} />
    </section>
  );
}
