import { useState } from "react";
import { Button } from "../../../shared/cabinet/ui/button";
import { childAccountsApi, type ChildManagement, type TransferTarget } from "./api";
import type { ChildCommand } from "./use-child-command";

type Action = "reset" | "release" | "cancel" | "accept" | "offer";
const confirmations: Record<Action, { text: string; label: string; notice: string }> = {
  reset: {
    text: "Выдать новый пароль? Прежний пароль и сессии ребёнка перестанут действовать.",
    label: "Подтвердить сброс пароля",
    notice: "Новый пароль выпущен.",
  },
  release: {
    text: "Прекратить управление входом? Ребёнок сохранит аккаунт и пароль, сможет менять пароль самостоятельно. Его текущие сессии завершатся.",
    label: "Подтвердить прекращение управления",
    notice: "Управление прекращено. Учебный аккаунт сохранён.",
  },
  cancel: {
    text: "Отменить ещё не принятую передачу? Вы останетесь управляющим.",
    label: "Подтвердить отмену передачи",
    notice: "Предложение передачи отменено.",
  },
  accept: {
    text: "Принять управление? Вы получите новый пароль; прежние сессии ребёнка завершатся.",
    label: "Подтвердить принятие управления",
    notice: "Управление передано вам.",
  },
  offer: {
    text: "Предложить выбранному взрослому принять управление? До его принятия вы сохраните полномочия.",
    label: "Подтвердить передачу управления",
    notice: "Предложение отправлено выбранному взрослому.",
  },
};

export function ManagementActions({
  management,
  accountId,
  cardId,
  targets = [],
  command,
}: {
  management: ChildManagement;
  accountId: string;
  cardId?: string;
  targets?: TransferTarget[];
  command: ChildCommand;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [targetId, setTargetId] = useState("");
  const manager = management.manager_id === accountId;
  const pending = management.pending_manager_id === accountId;
  const disabled = command.busy || !!command.credentials;
  const selected = targets.find((target) => target.account_id === targetId);
  async function confirm() {
    if (!action || disabled) return;
    const childId = management.account_id;
    let operation;
    if (action === "reset" && manager) operation = () => childAccountsApi.reset(childId);
    if (action === "release" && manager) operation = () => childAccountsApi.release(childId);
    if (action === "cancel" && manager && management.pending_manager_id)
      operation = () => childAccountsApi.cancelTransfer(childId);
    if (action === "accept" && pending && cardId) operation = () => childAccountsApi.accept(cardId);
    if (action === "offer" && manager && cardId && selected)
      operation = () => childAccountsApi.offer(cardId, selected.account_id);
    if (!operation) return;
    if (await command.run(operation, confirmations[action].notice)) setAction(null);
  }
  if (!manager && !pending)
    return <p className="m-0 text-sm text-muted-foreground">Вы не управляете этим входом.</p>;
  return (
    <div className="grid min-w-0 gap-3">
      <p className="m-0 text-sm font-semibold">
        {manager ? "Вы управляете входом ребёнка." : "Вам предложено управление входом ребёнка."}
      </p>
      {manager && management.pending_manager_id && (
        <p className="m-0 text-sm text-muted-foreground">
          Передача ожидает принятия другим взрослым.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {manager && (
          <>
            <Button
              className="h-auto min-h-9 max-w-full whitespace-normal text-center"
              type="button"
              disabled={disabled}
              onClick={() => setAction("reset")}
            >
              Сбросить пароль ребёнка
            </Button>
            <Button
              className="h-auto min-h-9 max-w-full whitespace-normal text-center"
              type="button"
              disabled={disabled}
              onClick={() => setAction("release")}
            >
              Прекратить управление
            </Button>
            {management.pending_manager_id && (
              <Button
                className="h-auto min-h-9 max-w-full whitespace-normal text-center"
                type="button"
                disabled={disabled}
                onClick={() => setAction("cancel")}
              >
                Отменить передачу
              </Button>
            )}
          </>
        )}
        {pending && cardId && (
          <Button
            className="h-auto min-h-9 max-w-full whitespace-normal text-center"
            type="button"
            variant="primary"
            disabled={disabled}
            onClick={() => setAction("accept")}
          >
            Принять управление
          </Button>
        )}
      </div>
      {manager && cardId && targets.length > 0 && (
        <fieldset disabled={disabled} className="grid min-w-0 gap-3 rounded-xl border p-3">
          <legend className="px-1 text-sm font-bold">Передать управление</legend>
          <label className="grid gap-1 text-sm font-bold">
            Получатель управления
            <select
              className="w-full min-w-0 rounded-xl border bg-card p-2"
              value={targetId}
              onChange={(event) => {
                setTargetId(event.target.value);
                setAction(null);
              }}
            >
              <option value="">Выберите подключённого взрослого</option>
              {targets.map((target) => (
                <option key={target.account_id} value={target.account_id}>
                  {target.display_name || target.account_id}
                </option>
              ))}
            </select>
          </label>
          <Button
            className="h-auto min-h-9 max-w-full whitespace-normal text-center"
            type="button"
            disabled={!selected}
            onClick={() => setAction("offer")}
          >
            Предложить передачу
          </Button>
        </fieldset>
      )}
      {action && (
        <div
          role="group"
          aria-label="Подтверждение действия с детским входом"
          className="grid gap-3 rounded-xl border bg-secondary p-3"
        >
          <p className="m-0 text-sm">
            {confirmations[action].text}
            {action === "offer" && selected
              ? ` Получатель: ${selected.display_name || selected.account_id}.`
              : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              className="h-auto min-h-9 max-w-full whitespace-normal text-center"
              type="button"
              variant="primary"
              disabled={disabled}
              loading={command.busy}
              onClick={() => void confirm()}
            >
              {confirmations[action].label}
            </Button>
            <Button
              className="h-auto min-h-9 max-w-full whitespace-normal text-center"
              type="button"
              disabled={command.busy}
              onClick={() => setAction(null)}
            >
              Отмена
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
