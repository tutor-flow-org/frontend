import styles from "./brand-mark.module.css";

/** Та же векторная айдентика для лендинга и кабинетов; ссылка задаётся вызывающим компонентом. */
export function BrandMark({ compactAt = 359 }: { compactAt?: number }) {
  return (
    <picture className={styles.artwork}>
      <source media={`(max-width: ${compactAt}px)`} srcSet="/landing/assets/brand/tutor-mark.svg" />
      <img
        src="/landing/assets/brand/tutor-logo.svg"
        width="1724"
        height="390"
        alt=""
        aria-hidden="true"
      />
    </picture>
  );
}
