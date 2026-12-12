import { useState } from "react";
import { describeError } from "../../../shared/api/client";
import { keys } from "../../../shared/api/query-keys";
import { useSessionQuery } from "../../../shared/api/query";
import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { Button } from "../../../shared/cabinet/ui/button";
import { useAccountIdentity } from "../auth/use-account";
import { childAccountsApi } from "./api";
import { useChildCommand, type ChildCommand } from "./use-child-command";
import { ManagementActions } from "./management-actions";
import { IssuedCredentials } from "./issued-credentials";

function CommandResult({ command }: { command: ChildCommand }) {
  return (
    <>
      {command.error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {command.error}
        </p>
      )}
      {command.notice && (
        <p role="status" className="m-0 text-sm font-semibold">
          {command.notice}
        </p>
      )}
      {command.credentials && (
        <IssuedCredentials value={command.credentials} onDismiss={command.clearCredentials} />
      )}
    </>
  );
}

export function ChildAccountPanel({ cardId }: { cardId: string }) {
  const identity = useAccountIdentity();
  const query = useSessionQuery(keys.childStatus(cardId), (signal) =>
    childAccountsApi.status(cardId, signal),
  );
  const command = useChildCommand();
  const [confirm, setConfirm] = useState(false);
  const status = query.data;
  const error = query.error ?? identity.error;
  return (
    <section aria-label="Детский вход" className="grid min-w-0 gap-4">
      <p className="m-0 text-sm text-muted-foreground">
        Отдельный вход даёт ребёнку собственный кабинет ученика. Управление входом не меняет права
        согласования расписания.
      </p>
      <CommandResult command={command} />
      {error && (
        <div role="alert" className="grid gap-2 text-sm">
          <p>Не удалось обновить состояние входа: {describeError(error)}</p>
          <Button
            className="h-auto min-h-9 max-w-full whitespace-normal text-center"
            type="button"
            onClick={() => {
              void query.refetch();
              void identity.refetch();
            }}
          >
            Повторить загрузку входа
          </Button>
        </div>
      )}
      {!status && !error && <p role="status">Загружаем состояние входа…</p>}
      {status?.can_create && (
        <>
          <Button
            className="h-auto min-h-9 max-w-full whitespace-normal text-center"
            type="button"
            variant="primary"
            disabled={command.busy || !!command.credentials}
            onClick={() => setConfirm(true)}
          >
            Создать вход ребёнку
          </Button>
          {confirm && (
            <div
              role="group"
              aria-label="Подтверждение создания детского входа"
              className="grid gap-3 rounded-xl border bg-secondary p-3"
            >
              <p className="m-0 text-sm">
                Будет создан отдельный аккаунт ребёнка. Вы станете управляющим; прежнее приглашение
                ученика перестанет действовать.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="h-auto min-h-9 max-w-full whitespace-normal text-center"
                  type="button"
                  variant="primary"
                  loading={command.busy}
                  disabled={command.busy || !!command.credentials}
                  onClick={async () => {
                    if (
                      await command.run(
                        () => childAccountsApi.create(cardId),
                        "Детский вход создан.",
                      )
                    )
                      setConfirm(false);
                  }}
                >
                  Подтвердить создание входа
                </Button>
                <Button
                  className="h-auto min-h-9 max-w-full whitespace-normal text-center"
                  type="button"
                  disabled={command.busy}
                  onClick={() => setConfirm(false)}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {status?.management && identity.data && (
        <ManagementActions
          management={status.management}
          accountId={identity.data.id}
          cardId={cardId}
          targets={status.transfer_targets}
          command={command}
        />
      )}
      {status && !status.can_create && !status.management && (
        <p className="m-0 text-sm">
          Новый детский вход для этой карточки сейчас создать нельзя. Управление самостоятельным
          аккаунтом ученика не назначается.
        </p>
      )}
    </section>
  );
}

function ManagedAccounts() {
  const query = useSessionQuery(keys.childAccounts, childAccountsApi.list);
  const identity = useAccountIdentity();
  const command = useChildCommand();
  const error = query.error ?? identity.error;
  return (
    <div className="grid min-w-0 gap-4">
      <p className="m-0 text-sm text-muted-foreground">
        Управление сохраняется и после отключения от карточки преподавателя. Создание входа и
        передача другому взрослому доступны внутри активной карточки.
      </p>
      <CommandResult command={command} />
      {error && (
        <div role="alert" className="grid gap-2 text-sm">
          <p>{describeError(error)}</p>
          <Button
            className="h-auto min-h-9 max-w-full whitespace-normal text-center"
            type="button"
            onClick={() => {
              void query.refetch();
              void identity.refetch();
            }}
          >
            Повторить загрузку входов
          </Button>
        </div>
      )}
      {!query.data && !error && <p role="status">Загружаем детские входы…</p>}
      {query.data?.length === 0 && (
        <p className="m-0 text-sm">Вы пока не управляете детскими входами.</p>
      )}
      {query.data?.map((management, index) => (
        <section
          key={management.account_id}
          aria-label={`Детский аккаунт ${index + 1}`}
          className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4"
        >
          <h3 className="m-0 text-lg font-bold">Детский аккаунт {index + 1}</h3>
          <p className="m-0 break-all text-xs text-muted-foreground">
            Идентификатор: {management.account_id}
          </p>
          {identity.data && (
            <ManagementActions
              management={management}
              accountId={identity.data.id}
              command={command}
            />
          )}
        </section>
      ))}
    </div>
  );
}
export function ManagedAccountsDetails() {
  return (
    <CabinetDetails title="Подробнее: детские входы">
      <ManagedAccounts />
    </CabinetDetails>
  );
}
