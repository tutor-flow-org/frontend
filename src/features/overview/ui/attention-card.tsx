import { useState, type ReactNode } from "react";
import {
  CircleCheck,
  X,
  Clock3,
  ClipboardCheck,
  Package,
  UserMinus,
  CreditCard,
} from "lucide-react";
import { navigate } from "../../../app/router";
import { teacherRoutes } from "../../../config/routes";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { AttentionItem, AttentionKind } from "../../../shared/cabinet/model/types";
import { attentionDestination, mainAttention } from "../model/overview";
import { Button } from "../../../shared/cabinet/ui/button";
import { OverviewSection } from "./overview-section";
import styles from "./overview.module.css";
import { cx } from "../../../shared/cabinet/ui/cx";
import { ICON_SIZE } from "../../../shared/cabinet/ui/icon";
import { useNotifier } from "../../../shared/cabinet/ui/notifications";
import { RowList } from "../../../shared/cabinet/ui/row-list";
import { studentsHref } from "../../students/ui/use-students-url";

const text = cabinet.teacher.overview.attention;
const attentionIcons = {
  lesson: Clock3,
  review: ClipboardCheck,
  package: Package,
  inactive: UserMinus,
  debt: CreditCard,
};

const kindStyles: Record<AttentionKind, string> = {
  debt: "bg-[var(--cab-bad-soft)] text-[var(--color-error)]",
  package: "bg-[var(--cab-warn-soft)] text-[var(--cab-warn)]",
  review: "bg-[var(--cab-tone-sky)] text-primary",
  lesson: "bg-[var(--cab-tone-sky)] text-primary",
  inactive: "bg-secondary text-muted-foreground",
};

export function AttentionCard({
  items,
  more,
  onAction,
  showIcon = false,
}: {
  items: AttentionItem[];
  more?: ReactNode;
  onAction?: (item: AttentionItem) => void;
  showIcon?: boolean;
}) {
  const { notify } = useNotifier();
  // Скрытые и выполненные пункты; пока нет сервера, живут до перезагрузки (OVERVIEW-7).
  const [hidden, setHidden] = useState<string[]>([]);
  const visible = mainAttention(
    items.filter((item) => !hidden.includes(item.id ?? item.kind)),
    [],
    text.maxItems,
  );

  const count = more && items.length > text.maxItems ? items.length : visible.length;
  const hide = (item: AttentionItem) => setHidden((current) => [...current, item.id ?? item.kind]);

  const act = (item: AttentionItem) => {
    if (onAction) {
      onAction(item);
      return;
    }
    const destination = attentionDestination(item);
    if (!destination) return;
    if (destination.to === "review") return navigate(teacherRoutes.review);
    if (destination.to === "student")
      return navigate(studentsHref("active", destination.studentId));
    hide(item);
    notify(text.lessonDone);
  };

  return (
    <OverviewSection
      title={text.title}
      icon={showIcon ? "attention" : undefined}
      action={<span className={styles.attentionCount}>{count}</span>}
    >
      {visible.length === 0 ? (
        <p className="m-0 flex items-center justify-center gap-2 py-6 text-sm font-bold text-muted-foreground">
          <span className="grid size-8 place-items-center rounded-full bg-highlight text-highlight-foreground">
            <CircleCheck size={ICON_SIZE} aria-hidden="true" />
          </span>
          {text.empty}
        </p>
      ) : (
        <RowList>
          {visible.map((item) => (
            // Кнопки всегда справа от текста: текст сжимается, а не перескакивает под кнопку (OVERVIEW-7).
            <div key={item.id ?? item.kind} className={styles.attentionRow}>
              <span
                className={cx(
                  "grid size-9.5 flex-none place-items-center rounded-full",
                  kindStyles[item.kind],
                )}
              >
                {(() => {
                  const Icon = attentionIcons[item.kind];
                  return <Icon size={20} aria-hidden="true" />;
                })()}
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-base font-extrabold">{item.title}</b>
                <small>{item.note}</small>
              </div>
              <Button size="sm" onClick={() => act(item)}>
                {item.actionLabel ?? text.actions[item.kind]}
              </Button>
              <button
                type="button"
                className={styles.dismiss}
                aria-label={text.hide(item.title)}
                onClick={() => hide(item)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
        </RowList>
      )}
      {more}
    </OverviewSection>
  );
}
