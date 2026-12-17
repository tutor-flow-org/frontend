import { TITLE_LIMIT } from "../limits";
import { useState, useCallback, useEffect, useRef } from "react";
import { useSessionCache } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeError } from "@/shared/api/client";
import {
  interactiveTestsApi,
  type InteractiveTest,
  type QuestionSpec,
} from "../../api/interactive-tests";
import {
  fromTest,
  toInput,
  questionSpec,
  MAX_QUESTIONS,
  reconcileSave,
  type EditorDraft,
} from "./model";

function initial(saved: InteractiveTest | null, revision = 0) {
  const draft: EditorDraft = saved
    ? fromTest(saved)
    : { title: "", items: [], shuffle: false, timeLimit: "" };
  return { draft, saved, dirty: false, revision };
}

export function useTestDraft() {
  const [state, setState] = useState(() => initial(null));
  const { draft, saved, dirty, revision } = state;
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const cache = useSessionCache();

  function open(test: InteractiveTest | null) {
    setState((current) => initial(test, current.revision + 1));
    setError("");
  }
  function change(next: EditorDraft) {
    setState((current) => ({ ...current, draft: next, dirty: true }));
    setError("");
  }
  function append(questions: QuestionSpec[], title?: string) {
    if (questions.length + draft.items.length > MAX_QUESTIONS) return false;
    const items = questions.map((q) => ({ key: crypto.randomUUID(), spec: questionSpec(q) }));
    change({
      ...draft,
      title: draft.title || title?.slice(0, TITLE_LIMIT) || "",
      items: [...draft.items, ...items],
    });
    return true;
  }
  const save = useCallback(async () => {
    if (lock.current || processing) return null;
    if (!dirty) return saved;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const input = toInput(draft);
      const updated = saved
        ? await interactiveTestsApi.update(saved.id, input)
        : await interactiveTestsApi.create(input);
      setState((current) => ({
        revision: current.revision,
        saved: updated,
        dirty: current.draft !== draft,
        draft: reconcileSave(current.draft, draft, updated),
      }));
      await cache.set(keys.test(updated.id), updated);
      await cache.invalidate(keys.testLists);
      return updated;
    } catch (reason) {
      setError(
        reason instanceof Error && reason.name === "Error" ? reason.message : describeError(reason),
      );
      return null;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }, [cache, dirty, draft, processing, saved]);
  useEffect(() => {
    if (!dirty || saving || processing || error) return;
    const timer = window.setTimeout(() => void save(), 1200);
    return () => window.clearTimeout(timer);
  }, [dirty, saving, processing, error, save]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return {
    revision,
    draft,
    saved,
    dirty,
    error,
    saving,
    processing,
    setProcessing,
    busy: saving || processing,
    open,
    save,
    change,
    append,
  };
}
export type TestDraft = ReturnType<typeof useTestDraft>;
