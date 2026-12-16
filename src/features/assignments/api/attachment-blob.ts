import { readResponse } from "../../../shared/api/client";

export const testImageTypes = new Set(["image/gif", "image/jpeg", "image/png", "image/webp"]);

export async function assignmentBlob(operation: Promise<{ response: Response; data?: Blob }>) {
  await readResponse(operation);
  const { response, data } = await operation;
  if (!data) throw new Error("Пустой ответ при загрузке файла.");
  const mediaType = response.headers.get("X-Assignment-Media-Type") ?? "";
  return testImageTypes.has(mediaType) && data.type !== mediaType
    ? new Blob([data], { type: mediaType })
    : data;
}
