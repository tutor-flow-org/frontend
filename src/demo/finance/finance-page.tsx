import { ChevronLeft, ChevronRight, Ellipsis, Plus } from "lucide-react";
import { useState } from "react";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { getCurrentMonth, getFinanceMonths, getFinanceOverview } from "../data";
import { shiftMonth } from "../../features/finance/model/finance";
import { formatMonthTitle } from "../../shared/dates/dates";
import { Button, IconButton } from "../../shared/cabinet/ui/button";
import { useNotifier } from "../../shared/cabinet/ui/notifications";
import { Button as KitButton } from "@/shared/ui/kit/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/kit/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/kit/select";
import { DebtsCard } from "./debts-card";
import { IncomeChart } from "./income-chart";
import { MoneyTiles } from "../../features/finance/ui/money-tiles";
import { RecordPaymentDialog } from "./record-payment-dialog";
import { OperationsCard } from "./operations-card";
import styles from "../../features/finance/ui/finance.module.css";
import { useFinanceUrl } from "./use-finance-url";

const text = cabinet.teacher.finance;

export function FinancePage() {
  const { notifySoon } = useNotifier();
  const months = getFinanceMonths();
  const { month, go } = useFinanceUrl(months, getCurrentMonth());
  const data = getFinanceOverview(month);
  const currentMonth = getCurrentMonth();
  const current = month === currentMonth ? data : getFinanceOverview(currentMonth);
  const [recording, setRecording] = useState<{ studentId: string | null } | null>(null);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div className={styles.period}>
          <h1>
            {text.title}
            <svg viewBox="0 0 160 15" preserveAspectRatio="none" aria-hidden="true">
              <path d="M2 10 52 3 35 12 101 4 91 10 155 6" />
            </svg>
          </h1>
          <div className={styles.monthControls}>
            <IconButton
              icon={ChevronLeft}
              label={text.prev}
              disabled={!months.includes(previous)}
              onClick={() => go(previous)}
            />
            <Select value={month} onValueChange={go}>
              <SelectTrigger aria-label={text.monthLabel} className={styles.monthSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((key) => (
                  <SelectItem key={key} value={key}>
                    {formatMonthTitle(`${key}-01`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <IconButton
              icon={ChevronRight}
              label={text.next}
              disabled={!months.includes(next)}
              onClick={() => go(next)}
            />
          </div>
        </div>
        <div className={styles.headingActions}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <KitButton variant="secondary" size="icon" aria-label={text.menuLabel}>
                <Ellipsis aria-hidden="true" />
              </KitButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => notifySoon(text.export)}>
                {text.export}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="primary" icon={Plus} onClick={() => setRecording({ studentId: null })}>
            {text.addPayment}
          </Button>
        </div>
      </header>
      <MoneyTiles data={data} />
      <div className={styles.middle}>
        <IncomeChart
          history={data.history}
          month={month}
          currentMonth={currentMonth}
          expected={current.expected.amount}
          onPick={go}
        />
        <DebtsCard data={data} onRecord={(studentId) => setRecording({ studentId })} />
      </div>
      <OperationsCard key={month} operations={data.operations} />
      <RecordPaymentDialog
        open={recording !== null}
        studentId={recording?.studentId}
        onClose={() => setRecording(null)}
      />
    </div>
  );
}
