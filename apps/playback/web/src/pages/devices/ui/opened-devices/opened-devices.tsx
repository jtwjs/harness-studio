import type { ComponentProps } from "react";

import { useChangeEvents } from "@/entities/day";
import { ruleQueries, useRefreshStatus } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { failureReason } from "@/widgets/app-shell";

import { hasProjectColumn } from "../../model/hook-columns";
import { DevicesBody } from "../devices-body";
import { DevicesFrame } from "../devices-frame";
import { DevicesSection } from "../devices-section";

interface OpenedDevicesProps
  extends
    Pick<ComponentProps<typeof DevicesBody>, "device">,
    Omit<ComponentProps<typeof DevicesSection>, "layout" | "isRefreshing"> {}

export const OpenedDevices = ({ device, ...section }: OpenedDevicesProps) => {
  const { project, days, day, search, onDevicePick } = section;
  const refreshStatus = useRefreshStatus();
  const { isRefreshing } = useChangeEvents({
    project,
    queryKey: ruleQueries.all(),
    onListChanged: refreshStatus,
  });

  return (
    <DevicesBody
      device={device}
      days={days}
      hasProjects={hasProjectColumn(project, search)}
    >
      {(layout) => (
        <AsyncBoundary
          key={`${project} ${days} ${day}`}
          pendingFallback={
            <DevicesFrame loading={{ days, layout, onDevicePick }} />
          }
          rejectedFallback={({ error, reset, isRetrying }) => (
            <Message
              place="page"
              title="장치의 목록을 받지 못했다"
              lines={[failureReason(error)]}
              action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
            />
          )}
        >
          <DevicesSection
            {...section}
            layout={layout}
            isRefreshing={isRefreshing}
          />
        </AsyncBoundary>
      )}
    </DevicesBody>
  );
};
