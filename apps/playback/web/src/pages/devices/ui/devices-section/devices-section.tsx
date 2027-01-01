import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import type { Device } from "@/entities/day";
import { ruleQueries, type SortOrder } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";
import { type Project, RefetchNote, useRefetchNote } from "@/widgets/app-shell";

import type { DevicesLayout } from "../../model/devices-layout";
import type { DevicesSearch } from "../../model/devices-search";
import { findPickedRow, pickedRow } from "../../model/picked-row";
import { shownOrder } from "../../model/sort-order";
import { BlockSummary } from "../block-summary";
import { DevicesFrame } from "../devices-frame";
import { HookTable } from "../hook-table";
import { OffListHooks } from "../off-list-hooks";
import { RuleTable } from "../rule-table";

interface DevicesSectionProps {
  projects: Project[];
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  search: DevicesSearch;
  layout: DevicesLayout;
  /** 다른 기간에서 이어받은 줄이다. 이 기간에 없어도 주소가 틀렸다고 알리지 않는다. */
  carriedRow: string | undefined;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  onDevicePick: (device: Device) => void;
  onHookPick: (hook: string) => void;
  onRulePick: (rule: string) => void;
  onSort: (order: SortOrder) => void;
}

export const DevicesSection = ({
  projects,
  project,
  days,
  day,
  search,
  layout,
  carriedRow,
  isRefreshing,
  onDevicePick,
  onHookPick,
  onRulePick,
  onSort,
}: DevicesSectionProps) => {
  const query = useSuspenseQuery(
    ruleQueries.list({ days, lastDay: day, project }),
  );
  const { data: status } = useQuery(ruleQueries.status());
  const note = useRefetchNote({ query, isRefreshing });
  const picked = pickedRow(search);
  const isPickedMissing =
    picked !== undefined &&
    findPickedRow(query.data.rows, search) === undefined;
  const table = { list: query.data, days, day, order: shownOrder(search) };

  return (
    <DevicesFrame>
      {isPickedMissing && (
        <Navigate
          to="."
          search={{
            ...search,
            hook: undefined,
            scene: undefined,
            rule: undefined,
          }}
          state={picked === carriedRow ? true : { missing: [layout.device] }}
          replace
        />
      )}
      <BlockSummary
        days={days}
        layout={layout}
        received={{ day, list: query.data }}
        onDevicePick={onDevicePick}
      />
      {layout.device === "hook" ? (
        <>
          <HookTable
            {...table}
            projects={projects}
            layout={layout}
            selectedHook={search.hook}
            onHookPick={onHookPick}
            onSort={onSort}
          />
          {status && status.offListHooks.length > 0 && (
            <OffListHooks hooks={status.offListHooks} />
          )}
        </>
      ) : (
        <RuleTable
          {...table}
          layout={layout}
          selectedRule={search.rule}
          onRulePick={onRulePick}
          onSort={onSort}
        />
      )}
      <RefetchNote {...note} />
    </DevicesFrame>
  );
};
