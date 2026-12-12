import { FileCheck2, Sparkles } from "lucide-react";
import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { FeatureSoon } from "../../../shared/cabinet/ui/feature-soon";

export function AssistantSoon() {
  return (
    <CabinetDetails title="Подробнее: ИИ-помощник">
      <p className="m-0 text-sm text-muted-foreground">
        ИИ-инструменты готовятся к подключению. Создание материалов и ручная работа с заданиями
        доступны сейчас.
      </p>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <FeatureSoon
          icon={Sparkles}
          title="Подготовка материалов"
          description="Здесь будет подготовка черновика задания с возможностью проверить и изменить его перед сохранением."
          action="Создать с ИИ"
        />
        <FeatureSoon
          icon={FileCheck2}
          title="Помощь с проверкой"
          description="Здесь появится помощь в разборе ответов. Решение о результате и публикации останется за преподавателем."
          action="Проверить с ИИ"
        />
      </div>
    </CabinetDetails>
  );
}
