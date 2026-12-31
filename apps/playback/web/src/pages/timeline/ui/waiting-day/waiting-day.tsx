import type { ReactNode } from "react";

import { DayRows } from "../day-rows";
import { StageLanes } from "../stage-lanes";

interface WaitingDayProps {
  panel: ReactNode;
}

export const WaitingDay = ({ panel }: WaitingDayProps) => (
  <DayRows panel={panel} map={<div className="h-15 rounded-md bg-base-none" />}>
    <StageLanes isLoading />
  </DayRows>
);
