import { cva } from "class-variance-authority";

import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";
import type { Project } from "@/widgets/app-shell";

import { projectNameIn } from "../../model/hook-groups";
import { type RuleProject, withOwnTexts } from "../../model/rule-texts";
import { judgmentCounts, NOT_JUDGED } from "../../model/rule-words";
import { RatioValue } from "../ratio-value";
import { RuleText } from "../rule-text";

interface RuleProjectsProps {
  label: string;
  ruleProjects: RuleProject[];
  projects: Project[];
}

export const RuleProjects = ({
  label,
  ruleProjects,
  projects,
}: RuleProjectsProps) => (
  <ul aria-label={label} className="flex flex-col gap-1">
    {withOwnTexts(ruleProjects).map(({ own, ...counts }) => (
      <li key={counts.project}>
        <ProjectCounts
          {...counts}
          name={projectNameIn(projects, counts.project)}
        />
        {own &&
          ("text" in own ? (
            <RuleText>{own.text}</RuleText>
          ) : (
            <p className="text-ink-mute">
              {`${projectNameIn(projects, own.sameAs)}의 글과 같다`}
            </p>
          ))}
      </li>
    ))}
  </ul>
);

interface ProjectCountsProps extends Pick<
  RuleProject,
  "judgments" | "drifted"
> {
  name: string;
}

const ProjectCounts = ({ name, judgments, drifted }: ProjectCountsProps) => {
  const counts = judgmentCounts({ judgments });

  return (
    <div className="flex h-5 items-center gap-4">
      <span title={name} className="min-w-0 flex-1 truncate">
        {name}
      </span>
      {counts === null ? (
        <NoValue>{NOT_JUDGED}</NoValue>
      ) : (
        <>
          <NamedCount name="위반" count={counts.violated} isStrong />
          <NamedCount name="지킴" count={counts.kept} />
          <span className="flex min-w-12 justify-end">
            <RatioValue ratio={drifted} isSmall />
          </span>
        </>
      )}
    </div>
  );
};

const countStyle = cva("font-mono text-value-small", {
  variants: {
    isZero: { true: "text-ink-mute", false: "text-ink" },
    isStrong: { true: "", false: "" },
  },
  compoundVariants: [
    { isZero: false, isStrong: true, className: "font-semibold" },
  ],
});

interface NamedCountProps {
  name: string;
  count: number;
  isStrong?: boolean;
}

const NamedCount = ({ name, count, isStrong = false }: NamedCountProps) => (
  <span className="flex min-w-14 justify-between gap-1">
    <span className="text-ink-mute">{name}</span>
    <span className={cn(countStyle({ isZero: count === 0, isStrong }))}>
      {formatCount(count)}
    </span>
  </span>
);
