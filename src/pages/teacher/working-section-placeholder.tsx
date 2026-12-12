import { ClipboardCheck, FileCheck2 } from "lucide-react";
import { teacherRoutes } from "../../config/routes";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { CalendarDays, CreditCard, ReceiptText, Wallet } from "lucide-react";
import { FeatureSoon } from "../../shared/cabinet/ui/feature-soon";
import { Button } from "../../shared/cabinet/ui/button";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { Card } from "../../shared/cabinet/ui/card";
import { StudyHeading } from "../../features/assignments/ui/study-heading";
import { MoneyTiles } from "../../features/finance/ui/money-tiles";
import finance from "../../features/finance/ui/finance.module.css";
import review from "../../features/review/ui/review.module.css";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";

export function WorkingSectionPlaceholder({ section }: { section: "finance" | "review" }) {
  if (section === "finance")
    return (
      <div className={finance.page}>
        <header className={finance.heading}>
          <div className={finance.period}>
            <h1>
              {cabinet.teacher.finance.title}
              <svg viewBox="0 0 160 15" preserveAspectRatio="none" aria-hidden="true">
                <path d="M2 10 52 3 35 12 101 4 91 10 155 6" />
              </svg>
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 max-[620px]:col-span-2 max-[620px]:row-start-2">
            <Button icon={CalendarDays} disabled>
              Период · скоро
            </Button>
            <Button icon={CreditCard} variant="primary" disabled>
              Записать оплату
            </Button>
          </div>
        </header>
        <p
          role="status"
          className="m-0 rounded-2xl border bg-card p-4 text-sm text-muted-foreground"
        >
          Учёт платежей готовится к подключению. Показатели ниже не содержат расчётных сумм.
        </p>
        <MoneyTiles data={null} />
        <div className={finance.middle}>
          <Card className={finance.card} title="Доходы">
            <div className="grid min-h-56 place-items-center text-center text-muted-foreground">
              Финансовые данные пока не подключены к рабочему кабинету.
            </div>
          </Card>
          <Card className={finance.card} title="Требует внимания">
            <FeatureSoon
              icon={Wallet}
              title="Оплаты и задолженность"
              description="Ожидаемые платежи, задолженность и остатки появятся после подключения финансового учёта."
              action="Посмотреть задолженность"
            />
          </Card>
        </div>
        <Card className={finance.card} title="Операции">
          <FeatureSoon
            icon={ReceiptText}
            title="Журнал операций"
            description="Здесь будет история оплат и списаний с выбором периода и ученика. Финансовых операций пока нет в этом интерфейсе."
            action="Добавить операцию"
          />
        </Card>
        <CabinetDetails>
          <p>
            Учёт платежей и финансовые операции подключаются отдельно. Суммы не вычисляются из цены
            занятий.
          </p>
        </CabinetDetails>
      </div>
    );
  return (
    <div className={review.page}>
      <StudyHeading title={cabinet.teacher.review.title} />
      <p role="status" className="m-0 rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
        Приём ответов, проверка и публикация результатов готовятся к подключению. Назначенные работы
        и их условия уже доступны.
      </p>
      <CabinetLink href={teacherRoutes.works}>Открыть назначенные работы</CabinetLink>
      <div className={review.columns}>
        <Card title="Работы на проверку">
          <FeatureSoon
            icon={ClipboardCheck}
            title="Очередь на проверку"
            description="После подключения сдачи здесь появятся работы с ответами учеников."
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
