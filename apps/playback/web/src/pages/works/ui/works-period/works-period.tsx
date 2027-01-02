import type { ComponentProps } from "react";

import { PeriodPicker } from "@/entities/day";

import { useToday } from "../../model/use-today";

interface WorksPeriodProps extends Omit<
  ComponentProps<typeof PeriodPicker>,
  "today"
> {
  project: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

export const WorksPeriod = ({
  project,
  listedDay,
  ...picker
}: WorksPeriodProps) => {
  const { days, day } = picker;
  const today = useToday({ project, days, day, listedDay });

  return <PeriodPicker {...picker} today={today} />;
};
