import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/shared/ui/brand-mark";
import { initialsOf } from "@/features/students/model/new-student";
import { Avatar } from "@/shared/cabinet/ui/avatar";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import styles from "./study.module.css";
export function StudyFrame({
  name,
  href,
  label,
  children,
}: {
  name: string;
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <header className={styles.bar}>
        <span>
          <BrandMark />
        </span>
        <CabinetLink href={href}>
          <ArrowLeft size={16} />
          {label}
        </CabinetLink>
        <Avatar initials={initialsOf(name)} color="peach" />
      </header>
      <div className={styles.study}>{children}</div>
    </div>
  );
}
