import { ClipboardCheck, FileCheck2 } from "lucide-react";
import { teacherRoutes } from "../../config/routes";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { FeatureSoon } from "../../shared/cabinet/ui/feature-soon";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { Card } from "../../shared/cabinet/ui/card";
import { StudyHeading } from "../../features/assignments/ui/study-heading";
import review from "../../features/review/ui/review.module.css";

export function WorkingSectionPlaceholder() {
  return (
    <div className={review.page}>
      <StudyHeading title={cabinet.teacher.review.title} />
      <p role="status" className="m-0 rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
        Ответы на тесты доступны в назначенных работах. Ручная оценка и публикация результатов
        готовятся к подключению.
      </p>
      <CabinetLink href={teacherRoutes.works}>Открыть назначенные работы</CabinetLink>
      <div className={review.columns}>
        <Card title="Работы на проверку">
          <FeatureSoon
            icon={ClipboardCheck}
            title="Очередь на проверку"
            description="Откройте назначенную работу, чтобы увидеть сданные ответы на тест."
            action="Открыть проверку"
          />
        </Card>
        <Card title="Результат проверки">
          <FeatureSoon
            icon={FileCheck2}
            title="Баллы и обратная связь"
            description="Здесь будет разбор выбранной работы, оценка и публикация результата преподавателем."
            action="Опубликовать результат"
          />
        </Card>
      </div>
    </div>
  );
}
