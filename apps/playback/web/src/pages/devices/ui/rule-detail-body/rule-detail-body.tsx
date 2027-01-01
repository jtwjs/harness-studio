import { useSuspenseQuery } from "@tanstack/react-query";

import { formatMoment } from "@/entities/day";
import type { ruleQueries } from "@/entities/rule";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";
import type { Project } from "@/widgets/app-shell";

import { hasSplitTexts } from "../../model/rule-texts";
import { verdictGroups } from "../../model/rule-verdicts";
import {
  DRIFTED_BRANCHES,
  driftedBranches,
  judgmentCounts,
  leftOutWords,
} from "../../model/rule-words";
import { DetailSection } from "../detail-section";
import { RatioValue } from "../ratio-value";
import { RuleProjects } from "../rule-projects";
import { VerdictGroup } from "../verdict-group";
import { ViolatedGroup } from "../violated-group";

interface RuleDetailBodyProps {
  query: ReturnType<typeof ruleQueries.detail>;
  reasonsQuery: ReturnType<typeof ruleQueries.reasons>;
  projects: Project[];
  /** 프로젝트마다의 줄을 둔다. */
  hasProjects: boolean;
}

export const RuleDetailBody = ({
  query,
  reasonsQuery,
  projects,
  hasProjects,
}: RuleDetailBodyProps) => {
  const { data } = useSuspenseQuery(query);
  const { row, verdicts, measured } = data;
  const ruleProjects = hasProjects ? (data.ruleProjects ?? []) : [];
  const counts = judgmentCounts(row);

  if (counts === null) {
    return (
      hasSplitTexts(ruleProjects) && (
        <DetailSection title="프로젝트마다의 글">
          <RuleProjects
            label="프로젝트마다의 글"
            ruleProjects={ruleProjects}
            projects={projects}
          />
        </DetailSection>
      )
    );
  }

  const judged = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const drifted = driftedBranches(row);
  const leftOut = leftOutWords(data);

  return (
    <>
      <DetailSection
        title={DRIFTED_BRANCHES}
        headSlot={
          <>
            {drifted ? (
              <RatioValue ratio={drifted} />
            ) : (
              <NoValue>위반이나 지킴 판정이 없다</NoValue>
            )}
            <span>
              {"판정 "}
              <span className="font-mono text-value-small">
                {formatCount(judged)}
              </span>
            </span>
            <span className="ml-auto text-ink-mute">
              {`${formatMoment(Date.parse(measured.readAt))} 기준`}
            </span>
          </>
        }
      >
        {(leftOut !== null || ruleProjects.length > 0) && (
          <div className="flex flex-col gap-2">
            {leftOut !== null && <p className="text-ink-mute">{leftOut}</p>}
            {ruleProjects.length > 0 && (
              <RuleProjects
                label="프로젝트마다의 위반"
                ruleProjects={ruleProjects}
                projects={projects}
              />
            )}
          </div>
        )}
      </DetailSection>
      {verdictGroups(verdicts ?? []).map(({ result, ...group }) =>
        result === "violated" ? (
          <ViolatedGroup key={result} {...group} reasonsQuery={reasonsQuery} />
        ) : (
          <VerdictGroup key={result} {...group} />
        ),
      )}
    </>
  );
};
