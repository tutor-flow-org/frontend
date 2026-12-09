import { BookOpen, Download, ExternalLink } from "lucide-react";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import type { StudentMaterial } from "../../../../shared/cabinet/model/types";
import { formatShortDate } from "../../../../shared/cabinet/model/dates";
import { formatBytes } from "../../model/materials";
import { cx } from "../../../../shared/cabinet/ui/cx";
import { MaterialIcon } from "../../../../shared/cabinet/ui/MaterialIcon";
import { learnText } from "../learn/learn.ru";
import styles from "./student-materials.module.css";

const text = learnText.materials;
const home = cabinet.student.home;
const kinds = cabinet.teacher.students.profile.materials.kinds;

export function StudentMaterialCard({
  material,
  featured,
  onOpen,
}: {
  material: StudentMaterial;
  featured: boolean;
  onOpen?: () => void;
}) {
  const isLink = material.kind === "link";
  return (
    <li className={cx(styles.card, featured && styles.featured)}>
      <article aria-label={material.title}>
        <div className={cx(styles.materialIcon, featured && styles.featuredIcon)}>
          <MaterialIcon kind={material.kind} />
        </div>
        <div className={styles.content}>
          <span className={cx(styles.badge, !material.openedAt && styles.new)}>
            {material.openedAt ? text.opened(formatShortDate(material.openedAt)) : home.materialNew}
          </span>
          <h2>{material.title}</h2>
          <p className={styles.meta}>
            {[
              kinds[material.kind],
              material.sizeBytes !== undefined ? formatBytes(material.sizeBytes) : null,
              home.materialSent(formatShortDate(material.sentAt)),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {material.note && (
            <p className={styles.note}>
              <BookOpen size={20} aria-hidden="true" />
              <span>{material.note}</span>
            </p>
          )}
        </div>
        <div className={styles.actions}>
          {material.url ? (
            <>
              <a
                className={cx(styles.open, featured && styles.primary)}
                href={material.url}
                target="_blank"
                rel="noreferrer"
                onClick={onOpen}
              >
                <ExternalLink size={19} aria-hidden="true" />
                {home.open}
              </a>
              {!isLink && (
                <a
                  className={styles.download}
                  href={material.url}
                  download={material.fileName}
                  target="_blank"
                  rel="noreferrer"
                  onClick={onOpen}
                  aria-label={text.downloadLabel(material.title)}
                  title={home.download}
                >
                  <Download size={19} aria-hidden="true" />
                </a>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className={cx(styles.open, featured && styles.primary)}
                disabled
                title={isLink ? text.noLink : text.noFile}
              >
                <ExternalLink size={19} aria-hidden="true" />
                {home.open}
              </button>
              <span className={styles.unavailable}>{isLink ? text.noLink : text.noFile}</span>
            </>
          )}
        </div>
      </article>
    </li>
  );
}
