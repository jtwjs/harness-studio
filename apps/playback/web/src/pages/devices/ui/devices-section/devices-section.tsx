import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import type { Device } from "@/entities/day";
import { ruleQueries, type SortOrder } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";
import { type Project, RefetchNote, useRefetchNote } from "@/widgets/app-shell";

import type { DevicesLayout } from "../../model/devices-layout";
import type { DevicesSearch } from "../../model/devices-search";
import { hookOrder } from "../../model/hook-columns";
import { hookKeyOf } from "../../model/hook-key";
import { BlockSummary } from "../block-summary";
import { DevicesFrame } from "../devices-frame";
import { HookTable } from "../hook-table";
import { OffListHooks } from "../off-list-hooks";

interface DevicesSectionProps {
  projects: Project[];
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  search: DevicesSearch;
  device: Device;
  layout: DevicesLayout;
  /** 다른 기간에서 이어받은 훅이다. 이 기간에 없어도 주소가 틀렸다고 알리지 않는다. */
  carriedHook: string | undefined;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  onDevicePick: (device: Device) => void;
  onHookPick: (hook: string) => void;
  onSort: (order: SortOrder) => void;
}

export const DevicesSection = ({
  projects,
  project,
  days,
  day,
  search,
  device,
  layout,
  carriedHook,
  isRefreshing,
  onDevicePick,
  onHookPick,
  onSort,
}: DevicesSectionProps) => {
  const query = useSuspenseQuery(
    ruleQueries.list({ days, lastDay: day, project }),
  );
  const { data: status } = useQuery(ruleQueries.status());
  const { rows } = query.data;
  const note = useRefetchNote({ query, isRefreshing });
  const isHookMissing =
    search.hook !== undefined &&
    !rows.some((row) => hookKeyOf(row) === search.hook);

  return (
    <DevicesFrame>
      {isHookMissing && (
        <Navigate
          to="."
          search={{ ...search, hook: undefined, scene: undefined }}
          state={search.hook === carriedHook ? true : { missing: ["hook"] }}
          replace
        />
      )}
      <BlockSummary
        device={device}
        days={days}
        layout={layout}
        received={{ day, list: query.data }}
        onDevicePick={onDevicePick}
      />
      {device === "hook" && (
        <>
          <HookTable
            list={query.data}
            days={days}
            day={day}
            projects={projects}
            layout={layout}
            order={hookOrder(search)}
            selectedHook={search.hook}
            onHookPick={onHookPick}
            onSort={onSort}
          />
          {status && status.offListHooks.length > 0 && (
            <OffListHooks hooks={status.offListHooks} />
          )}
        </>
      )}
      <RefetchNote {...note} />
    </DevicesFrame>
  );
};
