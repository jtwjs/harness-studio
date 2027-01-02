import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DeviceMark, formatMoment, projectFill } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { RetryButton } from "@/shared/ui/retry-button";
import { screenLink } from "@/widgets/app-shell";

import { NONE_WORDS } from "../../config/none-words";
import type { CardPeriod } from "../../model/card-graph";
import {
  actionCount,
  cardDay,
  type DashboardProject,
  hasNoRecord,
  lastActionMs,
  noRecordWords,
  verdictWords,
  workWords,
} from "../../model/project-card";
import { CardGraph } from "../card-graph";
import { ShareBar } from "../share-bar";
import { UnreadMark } from "../unread-mark";

const NUMBER = "font-mono text-value-small whitespace-nowrap";

interface ProjectCardProps {
  project: DashboardProject;
  period: CardPeriod;
  isRetrying: boolean;
  onRetry: () => void;
}

export const ProjectCard = ({
  project,
  period,
  isRetrying,
  onRetry,
}: ProjectCardProps) => {
  const { actions, verdicts } = project;
  if (hasNoRecord(project)) {
    return (
      <CardBox className="gap-1 pb-3">
        <CardHead project={project} />
        <p className="flex items-center gap-2 text-label whitespace-nowrap text-ink-mute">
          <span
            aria-hidden
            className="h-2 min-w-0 flex-1 rounded-xs bg-base-none"
          />
          {noRecordWords(project)}
        </p>
      </CardBox>
    );
  }

  return (
    <CardBox className="gap-3 pb-2.5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <CardHead project={project} fill={projectFill(project.colorIndex)} />
          {!("none" in actions) && (
            <p className="truncate text-label text-ink-body">
              {workWords(actions.lastWork)}
            </p>
          )}
        </div>
        <CardCounts project={project} days={period.days} />
      </div>
      {"none" in actions && actions.none === "unreadable" ? (
        <div className="flex flex-col items-center gap-2">
          <UnreadMark />
          <p className="text-center text-label text-ink-body">
            {`세션 기록 ${formatCount(actions.files)}개를 읽지 못했어요`}
          </p>
          <RetryButton
            isRetrying={isRetrying}
            className="relative"
            onRetry={onRetry}
          />
        </div>
      ) : (
        <CardActions actions={actions} />
      )}
      {!("none" in actions) && (
        <CardGraph
          name={project.name}
          colorIndex={project.colorIndex}
          slotCounts={actions.slots}
          actionTotal={actionCount(actions)}
          period={period}
        />
      )}
      <CardVerdicts verdicts={verdicts} />
    </CardBox>
  );
};

interface CardBoxProps {
  className: string;
  children: ReactNode;
}

const CardBox = ({ className, children }: CardBoxProps) => (
  <li
    className={cn(
      "group relative flex min-w-0 flex-col rounded-xl border border-line bg-surface px-4 pt-3",
      className,
    )}
  >
    {children}
  </li>
);

interface CardHeadProps {
  project: DashboardProject;
  /** 이름 앞의 선에 쓰는 프로젝트의 색이다. 없으면 선을 긋지 않는다. */
  fill?: string;
}

const CardHead = ({ project, fill }: CardHeadProps) => {
  const { key, name } = project;
  const atMs = lastActionMs(project);

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {fill && (
          <span aria-hidden className={cn("h-0.75 w-3.5 shrink-0", fill)} />
        )}
        <Link
          {...screenLink({
            project: key,
            screen: "timeline",
            search: { day: cardDay(project) },
          })}
          title={name}
          className="truncate text-heading text-ink group-hover:underline after:absolute after:inset-0 after:rounded-xl"
        >
          {name}
        </Link>
      </div>
      {atMs !== null && (
        <span className={cn(NUMBER, "text-ink-mute")}>
          {formatMoment(atMs)}
        </span>
      )}
    </div>
  );
};

const CardCounts = ({
  project: { actions, verdicts },
  days,
}: {
  project: DashboardProject;
  days: PeriodDays;
}) => (
  <div className="flex gap-3 text-label whitespace-nowrap text-ink-mute empty:hidden">
    {!("none" in actions) && (
      <>
        {days !== 1 && (
          <CardCount count={`${actions.activeDays}일`} of="활동" />
        )}
        {actions.works > 0 && (
          <CardCount count={formatCount(actions.works)} of="작업" />
        )}
        {actions.sessions > 0 && (
          <CardCount count={formatCount(actions.sessions)} of="세션" />
        )}
      </>
    )}
    {!("none" in verdicts) && (
      <CardCount count={formatCount(verdicts.violated)} of="위반" />
    )}
  </div>
);

const CardCount = ({ count, of }: { count: string; of: string }) => (
  <span className="flex gap-1">
    <span className={cn(NUMBER, "font-semibold text-ink")}>{count}</span>
    {of}
  </span>
);

const CardActions = ({ actions }: Pick<DashboardProject, "actions">) => (
  <div className="flex flex-col gap-1 text-label">
    <p className="flex justify-between">
      <span className="font-medium text-ink-body">행동</span>
      {"none" in actions ? (
        <span className="text-ink-mute">{NONE_WORDS[actions.none]}</span>
      ) : (
        <span className={cn(NUMBER, "text-ink-mute")}>
          {formatCount(actionCount(actions))}
        </span>
      )}
    </p>
    {"none" in actions && (
      <span aria-hidden className="h-2 rounded-xs bg-base-none" />
    )}
  </div>
);

const CardVerdicts = ({ verdicts }: Pick<DashboardProject, "verdicts">) => {
  const { rate, counts, share, noRule } = verdictWords(verdicts);
  const isNone = "none" in verdicts;
  const most = isNone ? null : verdicts.mostViolated;

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-label whitespace-nowrap">
          <span className="font-medium text-ink-body">규칙 준수율</span>
          {isNone && verdicts.none === "unreadable" ? (
            <UnreadMark />
          ) : (
            <span className="flex gap-2 text-ink-mute">
              <span
                className={cn(!isNone && [NUMBER, "font-semibold text-ink"])}
              >
                {rate}
              </span>
              {counts && <span className={NUMBER}>{counts}</span>}
            </span>
          )}
        </div>
        <ShareBar share={share} fillClassName="bg-device-rule" />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-line pt-1.75 text-label whitespace-nowrap text-ink-mute">
        {most ? (
          <>
            <span className="flex min-w-0 items-center gap-2">
              <DeviceMark device="rule" />
              <span className={cn(NUMBER, "truncate font-semibold text-ink")}>
                {most.rule}
              </span>
            </span>
            <span>{`위반 ${formatCount(most.violated)}`}</span>
          </>
        ) : (
          noRule
        )}
      </div>
    </>
  );
};
