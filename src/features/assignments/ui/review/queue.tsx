import type { CSSProperties } from "react";
import {
  CalendarClock,
  ChevronRight,
  Monitor,
  Play,
  ScanLine,
  Search,
  Eye,
  ClipboardCheck,
} from "lucide-react";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { Button } from "@/shared/cabinet/ui/button";
import { StatusPanel } from "@/shared/cabinet/ui/status-panel";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import { useSession } from "@/shared/cabinet/session/session-context";
import { formatInstant } from "@/shared/dates/instant";
import { navigate } from "@/app/router";
import { link, tabs, type Entry, type Stage } from "./model";
import style from "./review.module.css";
import tasks from "../tasks.module.css";

export function Avatar({ name }: { name: string }) {
  const tint = Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
  return (
    <span aria-hidden="true" className={style.avatar} data-tint={tint}>
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.slice(0, 1))
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Row({ row }: { row: Entry }) {
  const { timezone } = useSession();
  const { item, stage } = row;
  const late = item && row.due && Date.parse(item.submitted_at) > Date.parse(row.due);
  const Icon = item?.paper ? ScanLine : Monitor;
  const date = item ? formatInstant(item.submitted_at, timezone) : "";
  return (
    <CabinetLink href={link(row.work, item?.item_id)} className={style.row}>
      <span className={style.person}>
        <Avatar name={row.name} />
        <strong>{row.name}</strong>
      </span>
      <span className={style.topic}>
        <b>{row.title}</b>
        <small>
          <Icon />
          {item?.title && item.title !== row.title
            ? item.title
            : item?.paper
              ? "Скан работы"
              : "Онлайн-тест"}
        </small>
      </span>
      <span className={style.progress}>
        {!item ? (
          "Открыть"
        ) : stage === "pending" ? (
          <>
            <b>
              {item.graded} из {item.total}
            </b>
            <progress
              style={
                { "--step": 100 / Math.min(10, Math.max(1, item.total)) + "%" } as CSSProperties
              }
              value={item.graded}
              max={item.total}
              aria-label="Проверено вопросов"
            />
          </>
        ) : (
          <>
            <b>
              {item.points} из {item.maximum}
            </b>
            <small>
              {item.published
                ? "Опубликовано"
                : item.automatic === item.total
                  ? "Автопроверка"
                  : "Проверено"}
            </small>
          </>
        )}
      </span>
      <span className={style.time}>
        {date}
        {late && (
          <small className={style.late}>
            <CalendarClock />
            После срока
          </small>
        )}
      </span>
      <ChevronRight className={style.arrow} size={17} aria-hidden="true" />
    </CabinetLink>
  );
}
type Props = {
  rows: Entry[];
  tab: Stage;
  query: string;
  select: (s: Stage) => void;
  search: (s: string) => void;
};
export function ReviewQueue({ rows, tab, query, select, search }: Props) {
  const visible = rows.filter(
    (r) =>
      r.stage === tab &&
      [r.name, r.title, r.item?.title ?? ""].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  if (tab === "published") visible.reverse();
  const first = visible[0];
  const started = first?.item && first.item.graded > first.item.automatic;
  const legacy = rows.some((row) => !row.item);
  return (
    <section className={style.root} aria-label="Сданные работы">
      <div className={tasks.workspaceHeading}>
        <h1>Проверка</h1>
        {first && tab !== "published" && (
          <Button
            variant="primary"
            icon={tab === "ready" ? Eye : Play}
            onClick={() => navigate(link(first.work, first.item?.item_id))}
          >
            {tab === "ready" ? "Посмотреть итог" : started ? "Продолжить" : "Начать проверку"}
          </Button>
        )}
      </div>
      <div className={style.actions}>
        {legacy ? (
          <h2>Все сданные</h2>
        ) : (
          <div className={tasks.tabs}>
            <Tabs
              label="Статус проверки"
              selectedId={tab}
              onSelect={(v) => select(v as Stage)}
              items={Object.entries(tabs).map(([id, label]) => ({
                id,
                label,
                count: rows.filter((r) => r.stage === id).length,
              }))}
            />
          </div>
        )}
        <label className={style.find}>
          <Search size={17} />
          <input
            aria-label="Ученик или работа"
            placeholder="Ученик или работа"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {visible.length ? (
        <div className={style.box}>
          <div className={style.head}>
            <span>Ученик</span>
            <span>Работа</span>
            <span>{tab === "pending" ? "Проверено" : "Баллы"}</span>
            <span>Сдано</span>
          </div>
          {visible.map((r) => (
            <Row key={r.work + ":" + r.item?.item_id} row={r} />
          ))}
        </div>
      ) : (
        <StatusPanel
          icon={<ClipboardCheck />}
          title={
            query
              ? "Ничего не найдено"
              : tab === "pending"
                ? "Нет работ на проверку"
                : tab === "ready"
                  ? "Пока нечего публиковать"
                  : "Результатов пока нет"
          }
          action={
            query ? (
              <Button onClick={() => search("")}>Сбросить поиск</Button>
            ) : tab === "pending" && rows.some((r) => r.stage === "ready") ? (
              <Button onClick={() => select("ready")}>К публикации</Button>
            ) : null
          }
        />
      )}
    </section>
  );
}
