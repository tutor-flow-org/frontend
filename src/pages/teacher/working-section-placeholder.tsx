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
        </header>
        <MoneyTiles data={null} />
        <div className={finance.middle}>
          <Card className={finance.card} title="Доходы">
            <div className="grid min-h-56 place-items-center text-center text-muted-foreground">
              Финансовые данные пока не подключены к рабочему кабинету.
            </div>
          </Card>
          <Card className={finance.card} title="Требует внимания">
            <p>Данные об оплатах и задолженности пока недоступны.</p>
          </Card>
        </div>
        <Card className={finance.card} title="Операции">
          <p>Здесь появится история платежей и списаний.</p>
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
      <div className={review.columns}>
        <Card title="Работы на проверку">
          <p>Проверка результатов пока не подключена.</p>
        </Card>
        <Card title="Результат проверки">
          <p>Здесь появится выбранная работа ученика.</p>
        </Card>
      </div>
    </div>
  );
}
