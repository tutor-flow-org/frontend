import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  FileText,
  Image as ImageIcon,
  Link2,
  NotebookPen,
  Presentation,
  Search,
  X,
} from "lucide-react";
import { useSearch } from "@/app/router";
import { studentRoutes } from "@/config/routes";
import { worksApi, type StudentWork } from "@/features/assignments/api/works";
import { WorkContent } from "@/features/assignments/ui/works/work-content";
import type { CabinetCard } from "@/features/students/api/students";
import { describeError } from "@/shared/api/client";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { plural } from "@/shared/cabinet/model/plural";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { StatusPanel } from "@/shared/cabinet/ui/status-panel";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { library, matches, materialDate, materialHref, type Entry } from "./library";
import s from "./materials.module.css";

function Format({ m }: { m: Entry }) {
  const mime = m.media_type ?? "";
  const pdf = mime === "application/pdf";
  const slide = mime.includes("presentation") || mime.includes("powerpoint");
  const image = mime.startsWith("image/");
  const link = !m.filename && m.has_links;
  const Icon = slide
    ? Presentation
    : image
      ? ImageIcon
      : pdf || m.filename
        ? FileText
        : link
          ? Link2
          : NotebookPen;
  const label = pdf
    ? "PDF"
    : slide
      ? "Презентация"
      : image
        ? "Изображение"
        : m.filename
          ? "Файл"
          : link
            ? "Ссылка"
            : "Конспект";
  return (
    <span className={s.format} data-format={label} role="img" aria-label={label}>
      <Icon size={22} aria-hidden />
      {pdf && "PDF"}
    </span>
  );
}

function useMark(m: Entry) {
  const cache = useSessionCache();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { id, card_id } = m.work;
  const item = m.item_id;
  async function mark(change: { favorite: boolean } | { opened: true }) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await worksApi.markMaterial(card_id, id, item, change);
      await cache.invalidate(keys.studentWorkLists, keys.studentWorks(card_id));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, mark };
}

function Favorite({ m }: { m: Entry }) {
  const { busy, error, mark } = useMark(m);
  const label = (m.favorite ? "Убрать из избранного" : "В избранное") + " «" + m.title + "»";
  return (
    <>
      <button
        type="button"
        className={s.save}
        aria-label={label}
        aria-pressed={m.favorite}
        disabled={busy}
        onClick={() => void mark({ favorite: !m.favorite })}
      >
        <Bookmark aria-hidden size={21} fill={m.favorite ? "currentColor" : "none"} />
      </button>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </>
  );
}

function Reader({ m, date }: { m: Entry; date: string }) {
  const { id, card_id } = m.work;
  const detail = useSessionQuery(keys.studentWork(card_id, id), (signal) =>
    worksApi.studentDetail(card_id, id, signal),
  );
  const item = detail.data?.items?.find((i) => i.id === m.item_id);
  const { error, mark } = useMark(m);
  const sent = useRef(false);
  const canOpen =
    !!item?.material && !detail.data?.cancelled_at && !detail.isError && detail.isFetchedAfterMount;
  useEffect(() => {
    if (canOpen && !sent.current && !m.opened) {
      sent.current = true;
      void mark({ opened: true });
    }
  }, [canOpen, m.opened, mark]);
  if (detail.isError)
    return (
      <StatusPanel
        tone="error"
        title="Не удалось открыть материал"
        action={<Button onClick={() => void detail.refetch()}>Повторить</Button>}
      />
    );
  if (!detail.isFetchedAfterMount || !detail.data)
    return <StatusPanel tone="loading" title="Открываем материал…" />;
  if (!canOpen || !item?.material) return <p role="status">Материал больше недоступен.</p>;
  const { description } = item.material;
  return (
    <article className={s.reader} data-tone={m.folder.tone}>
      <div className={s.bar}>
        <strong>{m.folder.name}</strong>
        <span>{date}</span>
        <Favorite m={m} />
      </div>
      <h1>{item.material.title}</h1>
      {!m.work.library_only && <p className={s.source}>К заданию «{m.work.title}»</p>}
      {m.work.lesson_id && !m.work.archived && (
        <CabinetLink
          className={s.back}
          href={
            studentRoutes.schedule +
            "?" +
            new URLSearchParams({ card: card_id, lesson: m.work.lesson_id })
          }
        >
          К уроку <ArrowRight size={16} aria-hidden />
        </CabinetLink>
      )}
      <div className={s.comment}>
        <strong>{m.teacher}</strong>
        {description && <p>{description}</p>}
      </div>
      {error && (
        <div role="alert" className={s.error}>
          {error} <Button onClick={() => void mark({ opened: true })}>Повторить</Button>
        </div>
      )}
      <WorkContent
        workId={id}
        cardId={card_id}
        item={{ ...item, material: { ...item.material, description: null } }}
        files={detail.data.files}
        learnerView
        showCopy={false}
      />
    </article>
  );
}

type Props = { works: StudentWork[]; cards: CabinetCard[]; timezone: string };
export function StudentMaterials({ works, cards, timezone }: Props) {
  const { today } = useZonedNow(timezone);
  const cache = useSessionCache();
  // Новые выдачи и отложенные открытия, пока ученик оставил библиотеку на экране.
  useEffect(() => {
    function refresh() {
      if (!document.hidden) void cache.invalidate(keys.studentWorkLists);
    }
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [cache]);
  const params = new URLSearchParams(useSearch());
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [favorite, setFavorite] = useState(false);
  const { items, folders } = library(works, cards);
  const selected = folders.some(([key]) => key === subject) ? subject : "";
  const group = items.filter((m) => !selected || m.key === selected);
  const saved = group.filter((m) => m.favorite);
  const visible = (favorite ? saved : group).filter((m) => matches(m, query));
  const opened = items.find(
    (m) => m.work.id === params.get("work") && m.item_id === params.get("item"),
  );
  const date = (m: Entry) => materialDate(m, timezone, today);
  function reset() {
    setSubject("");
    setQuery("");
    setFavorite(false);
  }
  if (params.has("item"))
    return (
      <section className={s.root}>
        <CabinetLink href={studentRoutes.materials} className={s.back}>
          <ArrowLeft size={18} aria-hidden />К материалам
        </CabinetLink>
        {opened ? (
          <Reader key={opened.uid} m={opened} date={date(opened)} />
        ) : (
          <p role="status">Материал больше недоступен.</p>
        )}
      </section>
    );
  return (
    <section className={s.root}>
      <div className={s.bar}>
        <h1>Материалы</h1>
        {!!items.length && (
          <label className={s.search}>
            <Search size={19} aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Поиск по названию или репетитору"
              placeholder="Название или репетитор"
            />
          </label>
        )}
      </div>
      {!items.length ? (
        <div className={s.empty}>
          <h2>Пока нет материалов</h2>
          <p>Здесь появятся файлы, ссылки и конспекты от репетиторов.</p>
        </div>
      ) : (
        <>
          <div className={s.folders}>
            {folders.map(([key, { name, count, tone, symbol }]) => (
              <button
                className={s.folder}
                data-tone={tone}
                key={key}
                type="button"
                aria-pressed={selected === key}
                onClick={() => setSubject(key === selected ? "" : key)}
              >
                <strong>{name}</strong>
                <span>
                  {count} {plural(count, ["материал", "материала", "материалов"])}{" "}
                  {selected === key ? (
                    <Check size={16} aria-hidden />
                  ) : (
                    <ArrowRight size={16} aria-hidden />
                  )}
                </span>
                <span className={s.model} aria-hidden>
                  <i />
                  <i />
                  <em>{symbol}</em>
                </span>
              </button>
            ))}
          </div>
          <div className={s.bar}>
            <Tabs
              label="Материалы"
              selectedId={favorite ? "favorites" : "all"}
              onSelect={(id) => setFavorite(id === "favorites")}
              items={[
                { id: "all", label: "Все материалы", count: group.length },
                { id: "favorites", label: "Избранное", count: saved.length },
              ]}
            />
            {selected && (
              <button type="button" className={s.back} onClick={() => setSubject("")}>
                <X size={16} aria-hidden />
                Все предметы
              </button>
            )}
          </div>
          <div className={s.list} aria-live="polite">
            {visible.map((m) => (
              <div key={m.uid} className={s.row} data-tone={m.folder.tone}>
                <CabinetLink className={s.open} href={materialHref(m.work.id, m.item_id)}>
                  <Format m={m} />
                  <span>
                    <span className={s.name}>
                      {m.title}
                      {!m.opened && <b>Новое</b>}
                    </span>
                    <span className={s.meta}>
                      <strong>{m.folder.name}</strong>
                      <span>{m.teacher}</span>
                    </span>
                  </span>
                  <time dateTime={m.work.opens_at}>{date(m)}</time>
                </CabinetLink>
                <Favorite m={m} />
              </div>
            ))}
            {!visible.length && (
              <div className={s.empty}>
                <h2>{query.trim() ? "Ничего не нашлось" : "В избранном пока пусто"}</h2>
                <p>
                  {query.trim()
                    ? "Проверь название или имя репетитора."
                    : "Нажми на закладку рядом с материалом, чтобы сохранить его здесь."}
                </p>
                <button className={s.back} type="button" onClick={reset}>
                  Показать все материалы
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
