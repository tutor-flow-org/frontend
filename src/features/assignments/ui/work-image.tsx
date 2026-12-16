import { useEffect, useState } from "react";
import { worksApi } from "../api/works";
import { testImageTypes } from "../api/attachment-blob";

export function WorkImage({
  workId,
  itemId,
  fileId,
  cardId,
}: {
  workId: string;
  itemId: string;
  fileId: string;
  cardId?: string;
}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    let image: string | undefined;
    void worksApi
      .file(workId, itemId, fileId, cardId, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted && testImageTypes.has(blob.type)) {
          image = URL.createObjectURL(blob);
          setUrl(image);
        }
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      if (image) URL.revokeObjectURL(image);
    };
  }, [workId, itemId, fileId, cardId]);

  return url ? (
    <img
      src={url}
      alt="Иллюстрация к заданию"
      className="max-h-96 max-w-full rounded-lg object-contain"
    />
  ) : null;
}
