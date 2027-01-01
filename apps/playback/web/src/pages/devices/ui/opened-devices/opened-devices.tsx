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
import { pickedRow } from "../../model/picked-row";
import { rowIdOf } from "../../model/row-mover";
import { useDevicesAddress } from "../../model/use-devices-address";
import { useListPeriod } from "../../model/use-list-period";
import { useReceivedList } from "../../model/use-received-list";
import { DevicesBody } from "../devices-body";
import { DevicesFrame } from "../devices-frame";
import { DevicesSection } from "../devices-section";
import { DevicesShell } from "../devices-shell";
import { HookDetail } from "../hook-detail";
import { RuleDetail } from "../rule-detail";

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
  const [carriedRow, setCarriedRow] = useState<string>();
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
  const listPeriod = useListPeriod({ project, search, day });
  const { isPending, today, selected } = useReceivedList({
    period: listPeriod,
    listedDay,
    search,
  });
  const picked = pickedRow(search);

  const pickDays = (next: PeriodDays) => {
    setCarriedRow(picked);
    replaceView({ ...search, days: next });
  };

  const pickRow = (next: DevicesSearch) => {
    if (picked === undefined) openView(next);
    else replaceView(next);
  };

  const toggleScene = (scene: string) =>
    replaceView({
      ...search,
      scene: scene === search.scene ? undefined : scene,
    });

  const closeDetail = () =>
    replaceView({
      ...search,
      hook: undefined,
      scene: undefined,
      rule: undefined,
    });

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
        picked !== undefined && selected
          ? {
              id: picked,
              ownerId: rowIdOf(picked),
              content:
                selected.kind === "rule" ? (
                  <RuleDetail
                    key={picked}
                    listed={selected}
                    period={{ days, lastDay: day, project }}
                    projects={projects}
                    onClose={closeDetail}
                  />
                ) : (
                  <HookDetail
                    key={picked}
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
              projects={projects}
              period={listPeriod}
              day={day}
              search={search}
              layout={layout}
              carriedRow={carriedRow}
              isRefreshing={isRefreshing}
              onDevicePick={onDevicePick}
              onHookPick={(hook) =>
                pickRow({ ...search, hook, scene: undefined })
              }
              onRulePick={(rule) => pickRow({ ...search, rule })}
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
