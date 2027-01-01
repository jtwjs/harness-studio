import { useQuery } from "@tanstack/react-query";

import { ruleQueries } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { NoValue } from "@/shared/ui/no-value";
import { Skeleton } from "@/shared/ui/skeleton";
import type { Project } from "@/widgets/app-shell";

import {
  hasNoText,
  type RuleProject,
  sharedText,
} from "../../model/rule-texts";
import {
  fullViolationRateWords,
  judgmentCounts,
  NOT_JUDGED,
  strengthWord,
} from "../../model/rule-words";
import { CountCell } from "../count-cell";
import { CountValue } from "../count-value";
import { DetailPanel } from "../detail-panel";
import { RuleDetailBody } from "../rule-detail-body";
import { RuleText } from "../rule-text";

interface RuleDetailProps {
  /** 표의 줄이다. 상세가 오기 전에는 이 값을 보인다. */
  listed: RuleRow;
  period: Parameters<typeof ruleQueries.detail>[2];
  projects: Project[];
  onClose: () => void;
}

export const RuleDetail = ({
  listed,
  period,
  projects,
  onClose,
}: RuleDetailProps) => {
  const query = ruleQueries.detail(listed.kind, listed.id, period);
  // 상세는 아래의 본문이 받고, 여기서는 받은 것을 읽기만 한다.
  const { data, isError } = useQuery({ ...query, enabled: false });
  const row = data?.row ?? listed;

  return (
    <DetailPanel
      device="rule"
      name={listed.id}
      isNamed
      failureTitle="규칙의 상세를 받지 못했다"
      summary={
        <>
          <div className="flex flex-col gap-1 px-4 py-3 text-label">
            <p className="font-medium">{strengthWord(row)}</p>
            {data ? (
              <SharedText ruleProjects={data.ruleProjects ?? []} />
            ) : (
              !isError && <Skeleton width={240} />
            )}
            <p className="font-mono text-value-small wrap-anywhere text-ink-mute">
              {row.files.join(" · ")}
            </p>
          </div>
          <RuleCounts row={row} />
        </>
      }
      onClose={onClose}
    >
      <RuleDetailBody
        query={query}
        reasonsQuery={ruleQueries.reasons(listed.id, period)}
        projects={projects}
        hasProjects={period.project === null}
      />
    </DetailPanel>
  );
};

/** 글이 프로젝트끼리 다르면 아래의 프로젝트마다의 줄에서 보인다. */
const SharedText = ({ ruleProjects }: { ruleProjects: RuleProject[] }) => {
  const text = sharedText(ruleProjects);
  if (text !== null) return <RuleText>{text}</RuleText>;

  return (
    hasNoText(ruleProjects) && (
      <p>
        <NoValue>규칙의 글을 찾지 못했다</NoValue>
      </p>
    )
  );
};

const RuleCounts = ({ row }: { row: RuleRow }) => {
  const counts = judgmentCounts(row);

  return counts === null ? (
    <p className="border-t border-line px-4 py-3">
      <NoValue>{NOT_JUDGED}</NoValue>
    </p>
  ) : (
    <dl className="flex gap-4 border-t border-line px-4 py-2">
      <CountCell name="위반">
        <CountValue count={{ value: counts.violated }} isStrong />
      </CountCell>
      <CountCell name="지킴">
        <CountValue count={{ value: counts.kept }} isStrong />
      </CountCell>
      <CountCell name="해당 없음">
        <CountValue count={{ value: counts.notApplicable }} isStrong />
      </CountCell>
      <CountCell name="위반 비율">
        <span className="font-mono text-value text-ink">
          {fullViolationRateWords(row)}
        </span>
      </CountCell>
    </dl>
  );
};
