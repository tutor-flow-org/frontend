import { useState, type ReactNode } from "react";

/** Дополнительные рабочие сценарии не меняют основной экран и загружаются по запросу. */
export function CabinetDetails({
  title = "Подробнее",
  initiallyOpen = false,
  children,
}: {
  title?: ReactNode;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details
      className="my-5 rounded-2xl border border-border bg-card p-4"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-base font-bold">{title}</summary>
      {open && <div className="mt-4 grid min-w-0 gap-4">{children}</div>}
    </details>
  );
}
