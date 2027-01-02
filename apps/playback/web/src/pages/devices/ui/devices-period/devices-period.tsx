import type { ComponentProps } from "react";

import { PeriodPicker } from "@/entities/day";

import { useToday } from "../../model/use-today";

interface DevicesPeriodProps extends Omit<
  ComponentProps<typeof PeriodPicker>,
  "today"
> {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

export const DevicesPeriod = ({
  project,
  listedDay,
  ...picker
}: DevicesPeriodProps) => {
  const { days, day } = picker;
  const today = useToday({ project, days, day, listedDay });

  return <PeriodPicker {...picker} today={today} />;
};
