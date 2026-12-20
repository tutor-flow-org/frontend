import type { ComponentProps } from "react";
import {
  CalendarDays,
  ClipboardList,
  FolderOpen,
  LayoutGrid,
  NotebookPen,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { cx } from "../../../../shared/cabinet/ui/cx";
import { DialogContent } from "@/shared/ui/kit/dialog";
import { TabsList, TabsTrigger } from "@/shared/ui/kit/tabs";
import styles from "./overview.module.css";

const sheet = cabinet.teacher.students.sheet;
const text = cabinet.teacher.students.profile;
export type ProfileTab = (typeof text.tabs)[number]["id"];

const tabIcons: Record<ProfileTab, LucideIcon> = {
  overview: LayoutGrid,
  lessons: CalendarDays,
  tasks: ClipboardList,
  materials: FolderOpen,
  payments: Wallet,
  notes: NotebookPen,
};

/** Цвет вкладки: иконка всегда цветная, активная вкладка — таблетка того же тона на стекле (VIBE-18). */
const tabTones: Record<ProfileTab, { icon: string; active: string }> = {
  overview: { icon: "text-[#2346e6]", active: "data-[state=active]:bg-[var(--cab-blue-soft)]" },
  lessons: { icon: "text-[#2a9bff]", active: "data-[state=active]:bg-[var(--vibe-sky)]" },
  tasks: { icon: "text-[#7b4dff]", active: "data-[state=active]:bg-[var(--vibe-lavender)]" },
  materials: { icon: "text-[#12b76a]", active: "data-[state=active]:bg-[var(--vibe-mint)]" },
  payments: { icon: "text-[#f0479d]", active: "data-[state=active]:bg-[var(--vibe-pink)]" },
  notes: { icon: "text-[#ff8a3d]", active: "data-[state=active]:bg-[var(--vibe-peach)]" },
};

/** Общая исходная оболочка карточки для демо и рабочего API. */
export function StudentProfileContent(props: ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent
      {...props}
      showCloseButton={false}
      className={cx(
        styles.dialog,
        props.className,
        "top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:top-4 sm:left-4 sm:h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-none sm:rounded-2xl sm:border",
      )}
    />
  );
}

export function StudentProfileTabs({
  counts,
}: {
  counts?: Record<ProfileTab, number | "dot" | null>;
}) {
  return (
    <div className="sticky top-0 z-10 shrink-0 overflow-x-auto bg-background/85 px-5 py-3 backdrop-blur [scrollbar-width:none] sm:px-6">
      <TabsList
        aria-label={sheet.tabsLabel}
        className="h-auto w-max max-w-none gap-1.5 overflow-visible rounded-full border-0 bg-transparent p-0"
      >
        {text.tabs.map((item) => {
          const Icon = tabIcons[item.id];
          const count = counts?.[item.id];
          return (
            <TabsTrigger
              key={item.id}
              value={item.id}
              className={cx(
                "group h-10 gap-2 rounded-full border border-transparent px-4 text-[15px] font-bold text-muted-foreground transition-colors hover:bg-white/70 hover:text-foreground data-[state=active]:border-white data-[state=active]:text-foreground data-[state=active]:shadow-[0_6px_18px_rgb(24_40_120/0.08)]",
                tabTones[item.id].active,
              )}
            >
              <Icon aria-hidden="true" className={cx("size-[18px]", tabTones[item.id].icon)} />
              {item.label}
              {count === "dot" && (
                <span
                  className="size-2.5 rounded-full bg-destructive"
                  aria-label={text.tabCounts.debt}
                />
              )}
              {typeof count === "number" && count > 0 && (
                <span className="min-w-5 rounded-full bg-white/80 px-1.5 py-0.5 text-center text-[11px] leading-none font-extrabold text-muted-foreground tabular-nums group-data-[state=active]:text-foreground">
                  {count}
                </span>
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </div>
  );
}
