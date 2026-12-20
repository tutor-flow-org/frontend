import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";
import { ApiError } from "@/shared/api/client";
import { keys } from "@/shared/api/query-keys";
import { useSessionCache } from "@/shared/api/query";
import { worksApi, describeWorkError, type WorkDetail } from "../../api/works";
import { command, draftOf, type Draft, type Submitted } from "./model";

export function useReview(workId: string, item: Submitted) {
  const cache = useSessionCache();
  const [draft, setDraft] = useState(() => draftOf(item));
  const [saved, setSaved] = useState(draft);
  const [revision, setRevision] = useState(item.review?.revision ?? 0);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const lock = useRef(false);
  const dirty = draft !== saved;
  const blocker = useBlocker(dirty || !!saving);

  const save = useCallback(
    async (publish = false) => {
      if (lock.current || conflict || (!publish && draft === saved)) return false;
      lock.current = true;
      setSaving(publish ? "publish" : "draft");
      setError("");
      try {
        const updated = await worksApi.saveReview(
          workId,
          item.id,
          command(draft, revision, publish),
        );
        setSaved(draft);
        setRevision(updated.revision);
        await cache.set<WorkDetail>(
          keys.work(workId),
          (work) =>
            work && {
              ...work,
              items: work.items.map((i) => (i.id === item.id ? { ...i, review: updated } : i)),
            },
        );
        if (publish) await cache.invalidate(keys.works, keys.learner);
        else await cache.invalidate(keys.reviewLists);
        return true;
      } catch (reason) {
        setError(describeWorkError(reason));
        setConflict(reason instanceof ApiError && reason.code === "work_conflict");
        return false;
      } finally {
        lock.current = false;
        setSaving(null);
      }
    },
    [cache, conflict, draft, item.id, revision, saved, workId],
  );
  useEffect(() => {
    if (!dirty && !saving && blocker.state === "blocked") {
      blocker.proceed();
      return;
    }
    if (!dirty || saving || error) return;
    const timer = window.setTimeout(() => void save(), blocker.state === "blocked" ? 0 : 800);
    return () => window.clearTimeout(timer);
  }, [blocker, dirty, error, save, saving]);
  useEffect(() => {
    if (!dirty && !saving) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);
  function change(patch: Partial<Draft>) {
    if (!conflict) setError("");
    setDraft((previous) => ({ ...previous, ...patch }));
  }
  function reload(value: Submitted) {
    const fresh = draftOf(value);
    setDraft(fresh);
    setSaved(fresh);
    setRevision(value.review?.revision ?? 0);
    setError("");
    setConflict(false);
  }
  return { draft, change, save, saving, dirty, conflict, error, blocker, reload };
}
