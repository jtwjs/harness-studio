import type { ReactNode } from "react";

import type { Device } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { useElementWidth } from "@/shared/model/element-width";

import { type DevicesLayout, devicesLayout } from "../../model/devices-layout";

interface DevicesBodyProps {
  device: Device;
  days: PeriodDays;
  /** 막은 프로젝트를 보일 화면이다. */
  hasProjects: boolean;
  children: (layout: DevicesLayout) => ReactNode;
}

/** 본문의 폭을 재어 카드 · 표 · 뼈대가 같이 쓸 배치를 정한다. */
export const DevicesBody = ({
  device,
  days,
  hasProjects,
  children,
}: DevicesBodyProps) => {
  const { width, measure } = useElementWidth();

  return (
    <div ref={measure} className="flex min-h-0 flex-1 flex-col">
      {children(devicesLayout(width, { device, days, hasProjects }))}
    </div>
  );
};
