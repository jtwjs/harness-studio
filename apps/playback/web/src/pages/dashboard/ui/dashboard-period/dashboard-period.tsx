import type { ComponentProps } from "react";

import { PeriodPicker } from "@/entities/day";

import { useDashboardPeriod } from "../../model/use-dashboard-period";

interface DashboardPeriodProps
  extends
    Pick<
      ComponentProps<typeof PeriodPicker>,
      "days" | "onDaysPick" | "onDayOpen"
    >,
    Omit<Parameters<typeof useDashboardPeriod>[0], "days"> {}

export const DashboardPeriod = ({
  days,
  searchedDay,
  listedDay,
  isRefreshing,
  onDaysPick,
  onDayOpen,
}: DashboardPeriodProps) => {
  const { day, today, isRefetching } = useDashboardPeriod({
    days,
    searchedDay,
    listedDay,
    isRefreshing,
  });

  return (
    <div className="flex items-center gap-3">
      <span
        role="status"
        className="text-label whitespace-nowrap text-ink-mute"
      >
        {isRefetching && "받는 중"}
      </span>
      <PeriodPicker
        days={days}
        day={day}
        today={today}
        onDaysPick={onDaysPick}
        onDayOpen={onDayOpen}
      />
    </div>
  );
};
