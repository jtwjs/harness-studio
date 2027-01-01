import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import type { Device } from "@/entities/day";
import { type ListPeriod, ruleQueries, type SortOrder } from "@/entities/rule";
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
  /** 목록을 부르는 기간이다. */
  period: ListPeriod;
  /** 화면에 보이는 기간의 마지막 날이다. */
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
  period,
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
  const { days } = period;
  const query = useSuspenseQuery({
    ...ruleQueries.list(period),
    // 여는 부름은 `DevicesPage`가 한다. 본문은 프로젝트의 목록이 온 뒤에야 붙는다.
    refetchOnMount: false,
  });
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
          {query.data.offListHooks.length > 0 && (
            <OffListHooks hooks={query.data.offListHooks} />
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
