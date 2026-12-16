function focusError(node: HTMLParagraphElement | null) {
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: "nearest" });
}

/** Только для ошибок отправки, чтобы фоновое обновление не перехватывало фокус. */
export function FormError({ children }: { children: string }) {
  return (
    <p
      ref={focusError}
      role="alert"
      tabIndex={-1}
      className="m-0 scroll-my-24 text-sm font-bold text-destructive [overflow-wrap:anywhere]"
    >
      {children}
    </p>
  );
}
