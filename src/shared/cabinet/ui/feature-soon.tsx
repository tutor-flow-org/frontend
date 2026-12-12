import type { LucideIcon } from "lucide-react";
import { Button } from "./button";

/** An explicit unavailable state, without invented amounts, results or successful actions. */
export function FeatureSoon({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: string;
}) {
  return (
    <article className="grid min-w-0 content-start gap-3 rounded-2xl border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Icon size={24} aria-hidden="true" />
        </span>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground">
          Скоро
        </span>
      </div>
      <h3 className="m-0 text-lg font-extrabold">{title}</h3>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">{description}</p>
      {action && (
        <div>
          <Button type="button" className="h-auto min-h-9 max-w-full whitespace-normal" disabled>
            {action}
          </Button>
        </div>
      )}
    </article>
  );
}
