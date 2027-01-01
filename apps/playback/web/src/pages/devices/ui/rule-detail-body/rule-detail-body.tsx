import { useSuspenseQuery } from "@tanstack/react-query";

import { formatMoment } from "@/entities/day";
import type { ruleQueries } from "@/entities/rule";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";
import type { Project } from "@/widgets/app-shell";

import { hasSplitTexts } from "../../model/rule-texts";
import { verdictGroups } from "../../model/rule-verdicts";
import { driftedWorks, judgmentCounts } from "../../model/rule-words";
import { DetailSection } from "../detail-section";
import { RatioValue } from "../ratio-value";
import { RuleProjects } from "../rule-projects";
import { VerdictGroup } from "../verdict-group";

interface RuleDetailBodyProps {
  query: ReturnType<typeof ruleQueries.detail>;
  projects: Project[];
  /** 프로젝트마다의 줄을 둔다. */
  hasProjects: boolean;
}

export const RuleDetailBody = ({
  query,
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
  const drifted = driftedWorks(row);

  return (
    <>
      <DetailSection
        title="어긋난 작업"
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
        {ruleProjects.length > 0 && (
          <RuleProjects
            label="프로젝트마다의 위반"
            ruleProjects={ruleProjects}
            projects={projects}
          />
        )}
      </DetailSection>
      {verdictGroups(verdicts ?? []).map(({ result, ...group }) => (
        <VerdictGroup
          key={result}
          {...group}
          hasPlaces={result === "violated"}
        />
      ))}
    </>
  );
};
