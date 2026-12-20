import { Bell, CaretDown, Crown, Lifebuoy, List, SignOut } from "@phosphor-icons/react";
import { navigate } from "../../../app/router";
import { env } from "../../../config/env";
import { parentRoutes, routes, studentRoutes, teacherRoutes } from "../../../config/routes";
import { BrandMark } from "../../ui/brand-mark";
import { cabinet, type Role } from "../content/cabinet.ru";
import { initialsOf } from "../../../features/students/model/new-student";
import { useSession } from "../session/session-context";
import { Avatar } from "../ui/avatar";
import { CabinetLink } from "../ui/cabinet-link";
import { IconButton } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/kit/dropdown-menu";
import styles from "./layout.module.css";
import { CabinetSwitcher } from "../cabinet-switcher";
import { isCabinetActive } from "../navigation";
import { SheetTrigger } from "../../ui/kit/sheet";

const text = cabinet.shell;
const itemClass = "gap-2.5 rounded-lg px-2.5 py-2 text-sm font-bold";

type Props = {
  role: Role;
  pathname: string;
  menuOpen: boolean;
};

/**
 * Верхняя панель на всю ширину (VIBE-12): слева логотип и меню кабинетов, справа «Помощь»,
 * плашка тарифа (в демо у репетитора) и аватар с меню аккаунта — имя, роль, «Выйти».
 */
export function Topbar({ role, pathname, menuOpen }: Props) {
  const session = useSession();
  const parent = isCabinetActive(pathname, routes.parentCabinet);
  // В рабочей сборке репетитор — вошедший пользователь; ученик в шапке бывает только в демо.
  const person = session.demoPerson ?? {
    name: session.displayName,
    initials: initialsOf(session.displayName),
    color: role === "teacher" ? ("sky" as const) : ("peach" as const),
    roleLabel: role === "teacher" ? text.teacherRole : parent ? "Родитель" : "Ученик",
  };
  const help = env.supportUrl ?? `${routes.home}#faq`;
  const inbox =
    role === "teacher"
      ? teacherRoutes.notifications
      : parent
        ? parentRoutes.notifications
        : studentRoutes.notifications;

  return (
    <header className={styles.top}>
      <div className={styles.topLeft}>
        <SheetTrigger asChild>
          <IconButton
            icon={List}
            label={menuOpen ? text.closeMenu : text.openMenu}
            className={styles.burger}
            aria-expanded={menuOpen}
            aria-controls="cabinet-menu"
          />
        </SheetTrigger>
        <CabinetLink className={styles.logo} href={routes.home} aria-label={text.homeLabel}>
          <BrandMark compactAt={420} />
        </CabinetLink>
        <CabinetSwitcher
          className={styles.apps}
          pathname={pathname}
          access={
            session.cabinets ?? {
              teacherEnabled: true,
              studentAvailable: session.demo,
              parentAvailable: false,
            }
          }
        />
      </div>

      <div className={styles.me}>
        {!session.demo && (
          <CabinetLink
            href={inbox}
            className={styles.inbox}
            aria-label="Уведомления"
            aria-current={pathname === inbox ? "page" : undefined}
          >
            <Bell size={22} aria-hidden="true" />
          </CabinetLink>
        )}
        <a
          className={styles.help}
          href={help}
          aria-label={text.help}
          {...(env.supportUrl ? { target: "_blank", rel: "noreferrer" } : {})}
        >
          <Lifebuoy size={24} aria-hidden="true" />
          <span>{text.help}</span>
        </a>
        {session.demo && role === "teacher" && (
          <span className={styles.plan} title={text.planLabel} aria-label={text.planLabel}>
            <Crown size={20} weight="fill" aria-hidden="true" />
            {text.plan}
          </span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={styles.account} aria-label={text.account(person.name)}>
              <CaretDown size={18} weight="bold" className={styles.chevron} aria-hidden="true" />
              <span className={styles.avatarRing}>
                <Avatar initials={person.initials} color={person.color} />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-xl p-1.5">
            <DropdownMenuLabel className="grid gap-0.5 px-2.5 py-2">
              <b className="text-sm font-extrabold">{person.name}</b>
              <span className="text-xs font-semibold text-muted-foreground">
                {person.roleLabel}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {!env.demo && role === "teacher" && (
              <DropdownMenuItem
                className={itemClass}
                onSelect={() => navigate(teacherRoutes.settings)}
              >
                Настройки профиля
              </DropdownMenuItem>
            )}
            {!session.demo && role === "student" && !parent && (
              <>
                <DropdownMenuItem
                  className={itemClass}
                  onSelect={() => navigate(`${studentRoutes.home}?view=profile`)}
                >
                  Профиль и вход
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={itemClass}
                  onSelect={() => navigate(`${studentRoutes.home}?view=connections`)}
                >
                  Подключения к преподавателям
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem className={itemClass} onSelect={session.logout}>
              <SignOut size={18} aria-hidden="true" />
              {text.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
