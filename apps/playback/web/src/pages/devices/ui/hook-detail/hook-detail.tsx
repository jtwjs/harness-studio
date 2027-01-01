import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { DeviceMark, NO_COUNT_WORDS } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { IconButton } from "@/shared/ui/icon-button";
import { Message } from "@/shared/ui/message";
import { NoValue } from "@/shared/ui/no-value";
import { RetryButton } from "@/shared/ui/retry-button";
import { Skeleton } from "@/shared/ui/skeleton";
import { failureReason, type Project } from "@/widgets/app-shell";

import { hookNameOf } from "../../model/hook-key";
import { CountValue } from "../count-value";
import { HookDetailBody } from "../hook-detail-body";
import { RateValue } from "../rate-value";

const LOADING_ROWS = [88, 56, 104];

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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-12 shrink-0 items-start gap-2 border-b border-line px-4 pt-4 pb-1">
        <span className="flex h-6 shrink-0 items-center">
          <DeviceMark device="hook" />
        </span>
        <h2
          className={cn(
            "min-w-0 text-title wrap-anywhere text-ink",
            isNamed && "font-mono",
          )}
        >
          {hookNameOf(listed)}
        </h2>
        <IconButton
          label="닫기"
          onClick={onClose}
          className="-mt-0.5 ml-auto border-transparent"
        >
          <X />
        </IconButton>
      </div>
      <div className="relative steady-scrollbar min-h-0 flex-1 overflow-y-auto">
        <HookCounts row={data?.row ?? listed} isNamed={isNamed} />
        <AsyncBoundary
          pendingFallback={<BodySkeleton />}
          rejectedFallback={({ error, reset, isRetrying }) => (
            <Message
              place="panel"
              title="훅의 상세를 받지 못했다"
              lines={[failureReason(error)]}
              action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
              className="border-t border-line"
            />
          )}
        >
          <HookDetailBody
            query={query}
            projects={projects}
            hasProjects={period.project === null}
            openedScene={openedScene}
            onSceneToggle={onSceneToggle}
          />
        </AsyncBoundary>
      </div>
    </div>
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

interface CountCellProps {
  name: string;
  children: ReactNode;
}

const CountCell = ({ name, children }: CountCellProps) => (
  <div className="flex flex-1 flex-col gap-1">
    <dt className="text-label font-medium whitespace-nowrap">{name}</dt>
    <dd className="flex h-5 items-center">{children}</dd>
  </div>
);

const BodySkeleton = () => (
  <div className="border-t border-line px-4 py-2">
    {LOADING_ROWS.map((width) => (
      <div key={width} className="flex h-5 items-center">
        <Skeleton width={width} />
      </div>
    ))}
  </div>
);
