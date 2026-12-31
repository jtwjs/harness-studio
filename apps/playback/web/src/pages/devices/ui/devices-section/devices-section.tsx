import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { ruleQueries } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";
import { RefetchNote, useRefetchNote } from "@/widgets/app-shell";

import type { DevicesSearch } from "../../model/devices-search";
import { hookBlocks } from "../../model/hook-blocks";
import { hookKeyOf } from "../../model/hook-key";
import { DevicesFrame } from "../devices-frame";
import { KindLine } from "../kind-line";

interface DevicesSectionProps {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  search: DevicesSearch;
  /** 다른 기간에서 이어받은 훅이다. 이 기간에 없어도 주소가 틀렸다고 알리지 않는다. */
  carriedHook: string | undefined;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
}

export const DevicesSection = ({
  project,
  days,
  day,
  search,
  carriedHook,
  isRefreshing,
}: DevicesSectionProps) => {
  const query = useSuspenseQuery(
    ruleQueries.list({ days, lastDay: day, project }),
  );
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
      <KindLine blocks={hookBlocks(rows)} />
      <RefetchNote {...note} />
    </DevicesFrame>
  );
};
