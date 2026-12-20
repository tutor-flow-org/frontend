import { Check, ChevronsUpDown, Users } from "lucide-react";
import { useState } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { StudentColor } from "../../../shared/cabinet/model/types";
import { Avatar } from "../../../shared/cabinet/ui/avatar";
import { cx } from "../../../shared/cabinet/ui/cx";
import { Button } from "@/shared/ui/kit/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/kit/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/kit/popover";

import styles from "./schedule.module.css";

const text = cabinet.teacher.schedule.filters;

export type ComboboxStudent = { id: string; name: string; initials: string; color: StudentColor };

type Props = {
  students: ComboboxStudent[];
  required?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  value: string | null;
  onChange: (studentId: string | null) => void;
};

export function StudentCombobox({ students, value, onChange, required, ...accessibility }: Props) {
  const [open, setOpen] = useState(false);
  const selected = students.find((student) => student.id === value);

  const pick = (studentId: string | null) => {
    onChange(studentId);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          role="combobox"
          aria-expanded={open}
          {...accessibility}
          type="button"
          aria-label={required ? cabinet.teacher.schedule.live.create.student : text.student}
          className={cx("justify-between", required ? "w-full" : "w-52 max-[520px]:basis-full")}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected ? (
              <span aria-hidden="true">
                <Avatar initials={selected.initials} color={selected.color} />
              </span>
            ) : (
              <Users aria-hidden="true" className="text-muted-foreground" />
            )}
            <span className="truncate">
              {selected
                ? selected.name
                : required
                  ? cabinet.teacher.schedule.live.create.chooseStudent
                  : text.allStudents}
            </span>
          </span>
          <ChevronsUpDown aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 max-w-[calc(100vw-32px)] rounded-2xl p-0" align="start">
        <Command className={styles.studentOptions}>
          <CommandInput placeholder={text.searchStudent} />
          <CommandList>
            <CommandEmpty>{text.noStudents}</CommandEmpty>
            <CommandGroup>
              {!required && (
                <CommandItem value={text.allStudents} onSelect={() => pick(null)}>
                  <Check
                    aria-hidden="true"
                    className={cx(value === null ? "opacity-100" : "opacity-0")}
                  />
                  {text.allStudents}
                </CommandItem>
              )}
              {students.map((student) => (
                <CommandItem
                  key={student.id}
                  value={student.id}
                  keywords={[student.name]}
                  onSelect={() => pick(student.id)}
                >
                  <Check
                    aria-hidden="true"
                    className={cx(value === student.id ? "opacity-100" : "opacity-0")}
                  />
                  <span aria-hidden="true">
                    <Avatar initials={student.initials} color={student.color} />
                  </span>
                  <span className="truncate">{student.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
