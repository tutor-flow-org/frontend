import { lazy, Suspense } from "react";
const RichTextContent = lazy(() => import("./rich-text-content"));

/** Parsing and math fonts are loaded only when the full content is requested. */
export function RichText({ value }: { value: string }) {
  return (
    <Suspense fallback={<p className="m-0 whitespace-pre-wrap break-words">{value}</p>}>
      <RichTextContent value={value} />
    </Suspense>
  );
}
