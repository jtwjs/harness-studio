import { useQuery } from "@tanstack/react-query";

import { NO_COUNT_WORDS } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { NoValue } from "@/shared/ui/no-value";
import type { Project } from "@/widgets/app-shell";

import { hookNameOf } from "../../model/hook-key";
import { CountCell } from "../count-cell";
import { CountValue } from "../count-value";
import { DetailPanel } from "../detail-panel";
import { HookDetailBody } from "../hook-detail-body";
import { RateValue } from "../rate-value";

interface HookDetailProps {
  /** 표의 줄이다. 상세가 오기 전에는 이 값을 보인다. */
  listed: RuleRow;
  period: Parameters<typeof ruleQueries.detail>[2];
  projects: Project[];
  /** 펼친 장면이다. */
  openedScene: string | undefined;
  onSceneToggle: (scene: string) => void;
  onClose: () => void;
}

export const HookDetail = ({
  listed,
  period,
  projects,
  openedScene,
  onSceneToggle,
  onClose,
}: HookDetailProps) => {
  const query = ruleQueries.detail(listed.kind, listed.id, period);
  // 상세는 아래의 본문이 받고, 여기서는 받은 것을 읽기만 한다.
  const { data } = useQuery({ ...query, enabled: false });
  const isNamed = listed.kind === "hook";

  return (
    <DetailPanel
      device="hook"
      name={hookNameOf(listed)}
      isNamed={isNamed}
      failureTitle="훅의 상세를 받지 못했다"
      summary={<HookCounts row={data?.row ?? listed} isNamed={isNamed} />}
      onClose={onClose}
    >
      <HookDetailBody
        query={query}
        projects={projects}
        hasProjects={period.project === null}
        openedScene={openedScene}
        onSceneToggle={onSceneToggle}
      />
    </DetailPanel>
  );
};

interface HookCountsProps {
  row: RuleRow;
  isNamed: boolean;
}

/** 어느 훅인지 모르는 줄은 막음과 돈 횟수만 보인다. */
const HookCounts = ({ row, isNamed }: HookCountsProps) => (
  <dl className="flex px-4 py-2">
    <CountCell name="막음">
      <CountValue count={row.blocked} isStrong />
    </CountCell>
    <CountCell name="돈 횟수">
      {isNamed ? (
        row.ran && <CountValue count={row.ran} isStrong />
      ) : (
        <NoValue>{NO_COUNT_WORDS["no-record"]}</NoValue>
      )}
    </CountCell>
    {isNamed && (
      <>
        <CountCell name="막은 비율">
          {row.blockedRate && <RateValue rate={row.blockedRate} isStrong />}
        </CountCell>
        <CountCell name="세션 안 거듭">
          <CountValue count={row.againInSession} isStrong />
        </CountCell>
      </>
    )}
  </dl>
);
