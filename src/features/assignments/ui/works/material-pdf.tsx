import { useState, useEffect } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import { describeError } from "@/shared/api/client";
import { worksApi } from "../../api/works";
import type { MaterialFile } from "../../api/assignments";

type Props = { workId: string; itemId: string; cardId: string; file: MaterialFile };

function Preview({ workId, itemId, cardId, file }: Props) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let objectUrl = "";
    const controller = new AbortController();
    void worksApi
      .file(workId, itemId, file.id, cardId, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
        setUrl(objectUrl);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(describeError(reason));
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [workId, itemId, cardId, file.id]);
  if (error) return <p role="alert">{error}</p>;
  if (!url) return <p role="status">Открываем PDF…</p>;
  return (
    <div className="mt-3 grid gap-2">
      <a
        className="font-bold text-primary underline"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        Открыть в отдельной вкладке
      </a>
      <object
        data={url}
        type="application/pdf"
        aria-label={file.filename}
        className="h-[65vh] w-full rounded-xl"
      >
        Встроенный просмотр недоступен. Скачай файл или открой его в отдельной вкладке.
      </object>
    </div>
  );
}
export function MaterialPdf(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        icon={Eye}
        aria-expanded={open}
        aria-label={(open ? "Закрыть просмотр " : "Посмотреть PDF ") + props.file.filename}
        onClick={() => setOpen(!open)}
      >
        {open ? "Закрыть просмотр" : "Посмотреть PDF"}
      </Button>
      {open && <Preview {...props} />}
    </>
  );
}
