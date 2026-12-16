import Markdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import styles from "./rich-text.module.css";

export function materialUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : undefined;
  } catch {
    return undefined;
  }
}

export default function RichTextContent({ value }: { value: string }) {
  return (
    <div className={styles.content}>
      <Markdown
        skipHtml
        urlTransform={materialUrl}
        remarkPlugins={[remarkMath]}
        rehypePlugins={[
          [rehypeKatex, { trust: false, strict: "error", maxExpand: 200, maxSize: 20 }],
        ]}
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ src, alt }) =>
            typeof src === "string" && materialUrl(src) ? (
              <a href={src} target="_blank" rel="noopener noreferrer">
                {alt || "Открыть изображение"}
              </a>
            ) : (
              <span>{alt}</span>
            ),
          h1: ({ children }) => <h4>{children}</h4>,
          h2: ({ children }) => <h4>{children}</h4>,
          h3: ({ children }) => <h4>{children}</h4>,
        }}
      >
        {value}
      </Markdown>
    </div>
  );
}
