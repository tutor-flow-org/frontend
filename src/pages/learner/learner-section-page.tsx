import { BarChart3, BookOpenCheck, ClipboardList, History, Target } from "lucide-react";
import { FeatureSoon } from "../../shared/cabinet/ui/feature-soon";
import { studentRoutes } from "../../config/routes";
import { TrainerHero } from "../../features/learning/ui/trainer-hero";
import { ProgressView } from "../../features/learning/ui/progress-view";
import { MaterialsView } from "../../features/learning/ui/learn/materials-view";
import { learnText } from "../../features/learning/ui/learn/learn.ru";
import { Card } from "../../shared/cabinet/ui/card";
import { PageHead } from "../../shared/cabinet/ui/page-head";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import trainer from "../../features/learning/ui/trainer/trainer.module.css";

/** Прежние визуальные блоки сохраняются и при отсутствии подключённого серверного сценария. */
export function LearnerSectionPage({ pathname }: { pathname: string }) {
  if (pathname === studentRoutes.progress)
    return (
      <>
        <ProgressView progress={null} trainable={new Set()} unavailable />
        <div className="grid min-w-0 gap-4 lg:grid-cols-3">
          <FeatureSoon
            icon={BarChart3}
            title="Результаты по темам"
            description="Результаты появятся после подключения статистики выполненных работ."
          />
          <FeatureSoon
            icon={Target}
            title="Что повторить"
            description="Слабые места и рекомендации будут основаны на ваших результатах."
          />
          <FeatureSoon
            icon={History}
            title="Динамика обучения"
            description="История результатов поможет отслеживать изменения со временем."
          />
        </div>
        <CabinetLink href={studentRoutes.tasks}>Перейти к заданиям</CabinetLink>
      </>
    );
  if (pathname === studentRoutes.materials)
    return (
      <>
        <MaterialsView materials={[]} />
        <CabinetDetails title="Подробнее о материалах">
          <p>Материалы выданных работ доступны в разделе «Задания».</p>
          <CabinetLink href={studentRoutes.tasks}>Открыть задания</CabinetLink>
        </CabinetDetails>
      </>
    );
  if (pathname === studentRoutes.trainer)
    return (
      <div className={trainer.root}>
        <header className={trainer.heading}>
          <h1>{learnText.trainer.title}</h1>
        </header>
        <div className={trainer.grid}>
          <div className={trainer.main}>
            <section className={trainer.hero}>
              <TrainerHero
                canStart={false}
                emptyNote="Тренировки пока не подключены к рабочему кабинету."
              />
            </section>
            <section className={trainer.recommendations}>
              <h2>{learnText.trainer.recommendations}</h2>
              <FeatureSoon
                icon={Target}
                title="Подбор по результатам"
                description="Рекомендации и тренировки по слабым темам появятся после подключения тренажёра."
              />
            </section>
          </div>
          <aside className={trainer.aside}>
            <section className={trainer.controls}>
              <h2>Все тренировки</h2>
              <FeatureSoon
                icon={History}
                title="История тренировок"
                description="Завершённые тренировки и результаты будут храниться здесь."
              />
              <CabinetLink href={studentRoutes.tasks}>Открыть доступные задания</CabinetLink>
            </section>
          </aside>
        </div>
      </div>
    );
  return (
    <>
      <PageHead title="Вариант ЕГЭ" subtitle="Подготовка в привычном формате" />
      <Card title="Экзаменационная работа">
        <p role="status" className="m-0 text-sm text-muted-foreground">
          Экзаменационный режим — скоро. Варианты и сохранение результатов пока недоступны.
        </p>
        <div className="my-4 grid min-w-0 gap-4 md:grid-cols-2">
          <FeatureSoon
            icon={ClipboardList}
            title="Экзаменационный вариант"
            description="Прохождение по заданиям и навигация по ответам будут доступны после подключения режима."
            action="Начать вариант"
          />
          <FeatureSoon
            icon={BookOpenCheck}
            title="История и разбор"
            description="После подключения здесь появятся завершённые варианты и доступный разбор результатов."
          />
        </div>
        <CabinetLink href={studentRoutes.tasks}>Открыть задания преподавателя</CabinetLink>
      </Card>
    </>
  );
}
