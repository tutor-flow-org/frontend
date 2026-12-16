import { LearnerGroups } from "../../features/learner/learner-groups";
import { ApiError, describeError } from "../../shared/api/client";
import { useState } from "react";
import { LearnerProfileDetails } from "../../features/identity/child-accounts/learner-profile-details";
import {
  ChildAccountPanel,
  ManagedAccountsDetails,
} from "../../features/identity/child-accounts/child-account-panel";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { StudentWorksPage } from "../../features/assignments/ui/works/student-works-page";
import { AdultWorkResults } from "../../features/assignments/ui/works/adult-work-results";
import { ChevronRight } from "lucide-react";
import { keys } from "../../shared/api/query-keys";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { navigate, useSearch } from "../../app/router";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../../shared/ui/kit/dialog";
import { useNotifier } from "../../shared/cabinet/ui/notifications";
import { parentRoutes, routes, studentRoutes } from "../../config/routes";
import {
  studentsApi,
  type CabinetCard,
  type CabinetRole,
} from "../../features/students/api/students";
import { initialsOf } from "../../features/students/model/new-student";
import { cardColor } from "../../shared/cabinet/model/card-color";
import { Avatar } from "../../shared/cabinet/ui/avatar";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { Button } from "../../shared/cabinet/ui/button";
import { cardPath } from "./invite-page";
import { Heading, Panel } from "../../features/learner/learner-frame";
import { learner } from "../../features/learner/learner.ru";
import { LearnerLesson, LearnerSchedule } from "../../features/learner/learner-schedule";

const text = learner.cards;

type Load<T> = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; value: T };

function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, key: readonly unknown[]) {
  const query = useSessionQuery(key, load);
  const keepData =
    query.data !== undefined &&
    (!query.error ||
      !(query.error instanceof ApiError) ||
      query.error.status === 0 ||
      query.error.status >= 500);
  const state: Load<T> =
    query.isError && !keepData
      ? { kind: "failed" }
      : query.data !== undefined
        ? { kind: "ready", value: query.data }
        : { kind: "loading" };
  return { state, retry: () => void query.refetch(), refreshError: query.isError && keepData };
}

const Loading = () => (
  <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
    {learner.loading}
  </p>
);

function Facts({ card }: { card: CabinetCard }) {
  const rows = [
    { label: text.teacher, value: card.teacherName },
    ...(card.subject ? [{ label: text.subject, value: card.subject }] : []),
  ];
  return (
    <dl className="m-0 grid gap-3 sm:grid-cols-[auto_1fr] sm:gap-x-6">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-sm font-bold text-muted-foreground">{row.label}</dt>
          <dd className="m-0 text-base font-semibold">{row.value || text.notSet}</dd>
        </div>
      ))}
    </dl>
  );
}

function DisconnectCard({ role, card }: { role: CabinetRole; card: CabinetCard }) {
  const cache = useSessionCache();
  const { notify } = useNotifier();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const disconnect = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await studentsApi.disconnectMyCard(role, card.id);
    } catch (caught) {
      setError(describeError(caught));
      setBusy(false);
      return;
    }
    await cache.set<CabinetCard[]>(keys.learnerCards(role), (cards) =>
      cards?.filter((item) => item.id !== card.id),
    );
    notify("Подключение отключено");
    navigate(role === "parent" ? routes.parentCabinet : routes.studentCabinet, { replace: true });
    await cache.invalidate(keys.learner);
  };
  return (
    <CabinetDetails title="Управление подключением">
      <Dialog
        onOpenChange={(open) => {
          if (open) setError("");
        }}
      >
        <DialogTrigger asChild>
          <Button>Отключить подключение</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Отключить подключение?</DialogTitle>
          <DialogDescription>
            Вы потеряете доступ к занятиям и работам этой карточки. Для восстановления доступа
            попросите репетитора отправить новое приглашение.
          </DialogDescription>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <DialogClose asChild>
              <Button disabled={busy}>Оставить подключение</Button>
            </DialogClose>
            <Button disabled={busy} onClick={() => void disconnect()}>
              {busy ? "Отключаем…" : "Подтвердить отключение"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </CabinetDetails>
  );
}

function CardDetail({ role, id, workId }: { role: CabinetRole; id: string; workId?: string }) {
  const { state, retry, refreshError } = useLoad(
    (signal) => studentsApi.myCard(role, id, signal),
    keys.learnerCard(role, id),
  );
  const back = (
    <CabinetLink
      href={role === "parent" ? routes.parentCabinet : routes.studentCabinet}
      className="text-sm font-bold text-primary no-underline"
    >
      {text.back}
    </CabinetLink>
  );
  if (state.kind === "loading") return <Loading />;
  if (state.kind === "failed") {
    return (
      <>
        {back}
        <p
          className="m-0 rounded-2xl border border-dashed bg-card p-6 text-base font-semibold"
          role="alert"
        >
          {text.unavailable}
        </p>
        <Button onClick={retry}>{learner.retry}</Button>
      </>
    );
  }
  const card = state.value;
  const schedule = role === "parent" ? parentRoutes.schedule : studentRoutes.schedule;
  return (
    <>
      {back}
      {refreshError && (
        <p role="alert" className="grid gap-2 text-sm">
          Не удалось обновить карточку. Показаны последние загруженные данные.
          <Button type="button" onClick={retry}>
            Повторить обновление карточки
          </Button>
        </p>
      )}
      <div className="flex items-center gap-4">
        <Avatar initials={initialsOf(card.name || text.notSet)} color={cardColor(card.id)} large />
        <Heading title={card.name || text.notSet} />
      </div>
      <Panel>
        <Facts card={card} />
        {!card.archived && (
          <CabinetLink href={`${schedule}?${new URLSearchParams({ card: id })}`}>
            Открыть расписание
          </CabinetLink>
        )}
      </Panel>
      {role === "parent" && (
        <CabinetDetails title="Подробнее: детский вход">
          <ChildAccountPanel cardId={id} />
        </CabinetDetails>
      )}
      <CabinetDetails title="Подробнее: участие в группах">
        <LearnerGroups role={role} cardId={id} />
      </CabinetDetails>
      {role === "student" ? (
        <StudentWorksPage cardId={id} initialWorkId={workId} />
      ) : (
        <AdultWorkResults cardId={id} workId={workId} />
      )}
      {card.archived && <p className="text-sm text-muted-foreground">{text.archived}</p>}
      <DisconnectCard role={role} card={card} />
    </>
  );
}

function CardList({
  role,
  timezone,
  scheduleOnly,
  cardId,
  lessonId,
}: {
  role: CabinetRole;
  timezone: string;
  scheduleOnly: boolean;
  cardId: string | null;
  lessonId: string | null;
}) {
  const { state, retry, refreshError } = useLoad(
    (signal) => studentsApi.myCards(role, signal),
    keys.learnerCards(role),
  );
  const active =
    state.kind === "ready"
      ? state.value.filter((card) => !card.archived && (!cardId || card.id === cardId))
      : [];
  const lessonCard = lessonId && cardId ? active[0] : undefined;
  return (
    <div className="grid min-w-0 gap-5">
      <Heading
        title={
          lessonCard
            ? "Занятие"
            : scheduleOnly
              ? "Расписание"
              : role === "parent"
                ? text.parentTitle
                : text.studentTitle
        }
      />
      {state.kind === "loading" && <Loading />}
      {state.kind === "failed" && (
        <Panel>
          <p className="m-0 text-base font-semibold" role="alert">
            {learner.failed}
          </p>
          <span>
            <Button onClick={retry}>{learner.retry}</Button>
          </span>
        </Panel>
      )}
      {refreshError && (
        <Panel>
          <p role="alert">Не удалось обновить подключения.</p>
          <Button onClick={retry}>{learner.retry}</Button>
        </Panel>
      )}
      {state.kind === "ready" && state.value.length === 0 && (
        <p className="m-0 rounded-2xl border border-dashed bg-card p-6 text-base font-semibold text-muted-foreground">
          {text.empty}
        </p>
      )}
      {!scheduleOnly && state.kind === "ready" && state.value.length > 0 && (
        <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2" aria-label={text.listLabel}>
          {state.value.map((card) => (
            <li key={card.id}>
              <CabinetLink
                href={cardPath(role, card.id)}
                className="flex items-center gap-3 rounded-2xl border bg-card p-4 text-foreground no-underline transition-colors hover:bg-secondary/50"
              >
                <Avatar
                  initials={initialsOf(card.name || text.notSet)}
                  color={cardColor(card.id)}
                />
                <span className="grid min-w-0 flex-1">
                  <b className="break-words text-base font-extrabold">{card.name || text.notSet}</b>
                  <span className="break-words text-sm font-semibold text-muted-foreground">
                    {[
                      card.archived ? text.archived : null,
                      role === "parent" ? card.teacherName : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {role === "parent" && (
                    <span className="text-sm text-primary">Результаты работ</span>
                  )}
                </span>
                <ChevronRight
                  size={18}
                  className="flex-none text-muted-foreground"
                  aria-hidden="true"
                />
              </CabinetLink>
            </li>
          ))}
        </ul>
      )}
      {scheduleOnly && cardId && (
        <CabinetLink href={role === "parent" ? parentRoutes.schedule : studentRoutes.schedule}>
          Расписание всех подключений
        </CabinetLink>
      )}
      {scheduleOnly && state.kind === "ready" && state.value.length > 0 && active.length === 0 && (
        <p>Нет активных подключений для просмотра расписания.</p>
      )}
      {lessonCard && lessonId ? (
        <LearnerLesson
          key={`${lessonCard.id}:${lessonId}`}
          role={role}
          card={lessonCard}
          lessonId={lessonId}
          timezone={timezone}
        />
      ) : (
        (scheduleOnly || role === "parent") &&
        active.length > 0 && (
          <LearnerSchedule
            embedded={!scheduleOnly}
            role={role}
            cards={active}
            timezone={timezone}
          />
        )
      )}
      {!scheduleOnly && role === "parent" && (
        <>
          <LearnerProfileDetails />
          <ManagedAccountsDetails />
        </>
      )}
    </div>
  );
}

/** Кабинет ученика или родителя: карточки у репетиторов; ?card= — одна карточка. */
export function MyCardsPage({
  cabinetRole: role,
  timezone,
  scheduleOnly = false,
}: {
  cabinetRole: CabinetRole;
  timezone: string;
  scheduleOnly?: boolean;
}) {
  const params = new URLSearchParams(useSearch());
  const id = params.get("card");
  return id && !scheduleOnly ? (
    <CardDetail
      key={`${role}:${id}`}
      role={role}
      id={id}
      workId={params.get("work") ?? undefined}
    />
  ) : (
    <CardList
      key={role}
      role={role}
      timezone={timezone}
      scheduleOnly={scheduleOnly}
      cardId={id}
      lessonId={scheduleOnly ? params.get("lesson") : null}
    />
  );
}
