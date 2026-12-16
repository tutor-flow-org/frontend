import { teacherRoutes } from "../../../config/routes";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";

const sections = [
  ["tasksBank", "Материалы", "Материалы"],
  ["tests", "Интерактивные тесты", "Тесты"],
  ["works", "Назначенные работы", "Работы"],
] as const;

export function StudyNavigation({ active }: { active: "tests" | "works" }) {
  return (
    <nav
      aria-label="Учебная мастерская"
      className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap rounded-2xl border bg-card p-1 text-sm font-bold"
    >
      {sections.map(([id, label, shortLabel]) => (
        <CabinetLink
          key={id}
          href={teacherRoutes[id]}
          aria-current={id === active ? "page" : undefined}
          className="flex min-h-11 items-center justify-center rounded-xl px-1 text-center max-sm:text-xs max-sm:[overflow-wrap:anywhere] no-underline hover:bg-secondary aria-[current=page]:bg-accent aria-[current=page]:text-primary sm:px-4"
        >
          <span className="max-sm:sr-only">{label}</span>
          <span aria-hidden="true" className="sm:hidden">
            {shortLabel}
          </span>
        </CabinetLink>
      ))}
    </nav>
  );
}
