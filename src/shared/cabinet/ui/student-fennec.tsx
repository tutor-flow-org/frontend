import { useEffect, useRef } from "react";
import { starPainter } from "./star-painter";
import styles from "./student-fennec.module.css";

export function StudentFennec({ celebration = false }: { celebration?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const replay = useRef<() => void>(() => {});
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    const picture = image.current;
    if (!context || !picture) return;
    const paint = starPainter(context);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function play() {
      cancelAnimationFrame(frame);
      if (motion.matches) {
        paint(1);
        return;
      }
      const start = performance.now();
      function draw(now: number) {
        const progress = Math.max(0, Math.min(1, (now - start) / 1130));
        paint(progress);
        if (progress < 1) frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
    }
    replay.current = play;
    paint(1);
    if (picture.complete) play();
    else picture.addEventListener("load", play, { once: true });
    const stop = () => {
      cancelAnimationFrame(frame);
      paint(1);
    };
    motion.addEventListener("change", stop);
    return () => {
      cancelAnimationFrame(frame);
      picture.removeEventListener("load", play);
      motion.removeEventListener("change", stop);
    };
  }, []);
  const scene = (
    <span className={styles.scene} aria-hidden="true">
      <img
        ref={image}
        alt=""
        draggable="false"
        width={800}
        height={600}
        src="/student-main/fennec-star.webp"
        fetchPriority="high"
      />
      <canvas ref={canvas} width="400" height="400" />
    </span>
  );
  return celebration ? (
    <span className={styles.celebration}>{scene}</span>
  ) : (
    <button
      className={styles.fennec}
      type="button"
      aria-label="Подбросить звёздочку"
      onClick={() => replay.current()}
    >
      {scene}
    </button>
  );
}
