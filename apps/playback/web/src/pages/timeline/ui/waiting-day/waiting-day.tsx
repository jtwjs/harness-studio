import type { ReactNode } from "react";

import { DayRows } from "../day-frame";
import { MapPlace } from "../mini-map";
import { StageLanes } from "../stage-lanes";

interface WaitingDayProps {
  panel: ReactNode;
}

export const WaitingDay = ({ panel }: WaitingDayProps) => (
  <DayRows
    panel={panel}
    footer={
      <MapPlace>
        <div className="h-15 rounded-md bg-base-none" />
      </MapPlace>
    }
  >
    <StageLanes isLoading />
  </DayRows>
);
