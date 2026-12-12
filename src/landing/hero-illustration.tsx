import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { landingRedesign } from "../content/landing-redesign.ru";
import styles from "./hero-about.module.css";

const WIDTH = 1445;
const HEIGHT = 1088;
const illustration = "/landing/assets/hero-about/hero-illustration.webp";
const srcSet =
  "/landing/assets/hero-about/hero-illustration-900.webp 900w, " + `${illustration} 1445w`;
const sizes = "(max-width: 900px) calc(100vw - 40px), (max-width: 1199px) 65vw, 850px";

type Point = readonly [number, number];
type Piece = {
  id: string;
  bounds: readonly [number, number, number, number];
  outline: readonly Point[];
  duration: string;
  delay: string;
};

// Контуры отделяют декор исходной композиции, не затрагивая лицо, одежду и кресло.
const pieces: readonly Piece[] = [
  {
    id: "square",
    bounds: [450, 279, 239, 196],
    outline: [
      [484, 304],
      [522, 286],
      [582, 279],
      [622, 286],
      [649, 319],
      [677, 390],
      [681, 424],
      [649, 453],
      [535, 465],
      [519, 448],
      [502, 420],
      [493, 390],
      [480, 348],
    ],
    duration: "7.2s",
    delay: "-1.6s",
  },
  {
    id: "language",
    bounds: [925, 70, 520, 290],
    outline: [
      [1000, 78],
      [1250, 95],
      [1389, 146],
      [1436, 207],
      [1409, 326],
      [1352, 340],
      [970, 281],
      [929, 250],
      [942, 174],
      [960, 110],
    ],
    duration: "8.4s",
    delay: "-4.1s",
  },
];

function cropStyle(piece: Piece): CSSProperties {
  const [x, y, width, height] = piece.bounds;
  return {
    left: `${(x / WIDTH) * 100}%`,
    top: `${(y / HEIGHT) * 100}%`,
    width: `${(width / WIDTH) * 100}%`,
    height: `${(height / HEIGHT) * 100}%`,
    clipPath: `polygon(${piece.outline.map(([px, py]) => `${((px - x) / width) * 100}% ${((py - y) / height) * 100}%`).join(",")})`,
    animationDuration: piece.duration,
    animationDelay: piece.delay,
  };
}

export function HeroIllustration() {
  const maskId = useId();
  const scene = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const node = scene.current;
    if (!node) return;
    let inView = false;
    const update = () => setMoving(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <div ref={scene} className={styles.illustrationScene} data-moving={moving}>
      <svg className={styles.maskDefinitions} aria-hidden="true" focusable="false">
        <defs>
          <mask
            id={maskId}
            maskUnits="objectBoundingBox"
            maskContentUnits="objectBoundingBox"
            x="0"
            y="0"
            width="1"
            height="1"
          >
            <rect width="1" height="1" fill="white" />
            {pieces.map((piece) => (
              <polygon
                key={piece.id}
                fill="black"
                points={piece.outline.map(([x, y]) => `${x / WIDTH},${y / HEIGHT}`).join(" ")}
              />
            ))}
          </mask>
        </defs>
      </svg>
      <img
        className={`${styles.illustration} ${styles.illustrationBase}`}
        style={{ "--hero-piece-mask": `url(#${maskId})` } as CSSProperties}
        src={illustration}
        srcSet={srcSet}
        sizes={sizes}
        width={WIDTH}
        height={HEIGHT}
        alt={landingRedesign.hero.illustrationAlt}
        fetchPriority="high"
        decoding="async"
      />
      {pieces.map((piece) => {
        const [x, y, width, height] = piece.bounds;
        return (
          <div
            key={piece.id}
            className={styles.floatingPiece}
            style={cropStyle(piece)}
            data-hero-piece={piece.id}
            aria-hidden="true"
          >
            <img
              src={illustration}
              srcSet={srcSet}
              sizes={sizes}
              width={WIDTH}
              height={HEIGHT}
              alt=""
              decoding="async"
              style={{
                left: `${(-x / width) * 100}%`,
                top: `${(-y / height) * 100}%`,
                width: `${(WIDTH / width) * 100}%`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
