import { type ComponentProps, useState } from "react";

import {
  type Device,
  PeriodPicker,
  useChangeEvents,
  useOpenedDay,
} from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { failureReason, type Project } from "@/widgets/app-shell";

import { DEFAULT_DAYS, type DevicesSearch } from "../../model/devices-search";
import { hasProjectColumn } from "../../model/hook-columns";
import { hookRowId } from "../../model/hook-row-mover";
import { useDevicesAddress } from "../../model/use-devices-address";
import { useReceivedList } from "../../model/use-received-list";
import { DevicesBody } from "../devices-body";
import { DevicesFrame } from "../devices-frame";
import { DevicesSection } from "../devices-section";
import { DevicesShell } from "../devices-shell";
import { HookDetail } from "../hook-detail";

interface OpenedDevicesProps extends Pick<
  ComponentProps<typeof DevicesShell>,
  "onListRetry"
> {
  projects: Project[];
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  /** 마지막 행동이 있는 날이다. */
  lastDay: string | null;
  /** 목록을 받은 날이다. */
  listedDay: string;
  search: DevicesSearch;
  device: Device;
  onDevicePick: (device: Device) => void;
}

export const OpenedDevices = ({
  projects,
  project,
  lastDay,
  listedDay,
  search,
  device,
  onListRetry,
  onDevicePick,
}: OpenedDevicesProps) => {
  const [carriedHook, setCarriedHook] = useState<string>();
  const { openPeriod, openView, replaceView } = useDevicesAddress();
  const { isRefreshing } = useChangeEvents({
    project,
    queryKey: ruleQueries.all(),
  });
  const { days = DEFAULT_DAYS } = search;
  const day = useOpenedDay({
    project: { key: project, lastDay },
    addressDay: search.day,
    listedDay,
  });
  const { isPending, today, selected } = useReceivedList({
    project,
    days,
    day,
    listedDay,
    hook: search.hook,
  });

  const pickDays = (picked: PeriodDays) => {
    setCarriedHook(search.hook);
    replaceView({ ...search, days: picked });
  };

  const pickHook = (hook: string) => {
    const picked = { ...search, hook, scene: undefined };
    if (search.hook === undefined) openView(picked);
    else replaceView(picked);
  };

  const toggleScene = (scene: string) =>
    replaceView({
      ...search,
      scene: scene === search.scene ? undefined : scene,
    });

  const closeDetail = () =>
    replaceView({ ...search, hook: undefined, scene: undefined });

  return (
    <DevicesShell
      projects={projects}
      currentProject={project}
      isHarness={project === null}
      days={search.days}
      day={day}
      headSlot={
        <PeriodPicker
          days={days}
          day={day}
          today={today}
          onDaysPick={pickDays}
          onDayOpen={(next) =>
            openPeriod({ days: search.days, day: next, kind: search.kind })
          }
        />
      }
      detail={
        search.hook !== undefined && selected
          ? {
              id: search.hook,
              ownerId: hookRowId(search.hook),
              content: (
                <HookDetail
                  key={search.hook}
                  listed={selected}
                  period={{ days, lastDay: day, project }}
                  projects={projects}
                  openedScene={search.scene}
                  onSceneToggle={toggleScene}
                  onClose={closeDetail}
                />
              ),
              onClose: closeDetail,
            }
          : undefined
      }
      isListPending={isPending}
      onListRetry={onListRetry}
    >
      <DevicesBody days={days} hasProjects={hasProjectColumn(project, search)}>
        {(layout) => (
          <AsyncBoundary
            key={`${project} ${days} ${day}`}
            pendingFallback={
              <DevicesFrame loading={{ device, days, layout, onDevicePick }} />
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
              projects={projects}
              project={project}
              days={days}
              day={day}
              search={search}
              device={device}
              layout={layout}
              carriedHook={carriedHook}
              isRefreshing={isRefreshing}
              onDevicePick={onDevicePick}
              onHookPick={pickHook}
              onSort={({ column, direction }) =>
                replaceView({ ...search, sort: column, dir: direction })
              }
            />
          </AsyncBoundary>
        )}
      </DevicesBody>
    </DevicesShell>
  );
};
