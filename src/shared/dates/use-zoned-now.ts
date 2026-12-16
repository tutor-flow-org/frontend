import { useEffect, useState } from "react";
import { nowIn } from "./zoned";

/** Обновление часов раз в минуту и при возвращении во вкладку. */
export function useZonedNow(timezone: string, enabled = true) {
  const [instant, setInstant] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => {
      if (!document.hidden) setInstant(Date.now());
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled]);
  return { ...nowIn(timezone, instant), instant };
}
