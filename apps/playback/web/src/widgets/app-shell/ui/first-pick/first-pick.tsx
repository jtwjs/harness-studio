import { formatMonthDay, recentProjects } from "@/entities/day";
import type { FoundProjectsResponse, ProjectPick } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import { firstPickWords } from "../../model/first-pick-words";
import { AddOrChoose } from "../add-or-choose";
import { BodyGuide } from "../body-guide";

/** 추가한 프로젝트가 없고 찾은 것은 있을 때의 본문이다. */
export const FirstPick = ({ found }: { found: FoundProjectsResponse }) => {
  const recent = recentProjects(found);
  const words = firstPickWords({ recent, found: found.projects.length });
  const hasRecent = recent.length > 0;

  return (
    <BodyGuide look="card" title="볼 프로젝트 고르기" text={words.text}>
      {hasRecent && <RecentTable projects={recent} />}
      <AddOrChoose
        added={hasRecent ? { label: words.addRecent, projects: recent } : null}
        chooseLabel={words.choose}
      />
    </BodyGuide>
  );
};

const HEAD_CELL = "h-7 border-b border-line-strong text-label";
const SIDE_HEAD = "text-right font-medium whitespace-nowrap text-ink-mute";
const CELL = "h-12 border-b border-line py-1";
const VALUE =
  "text-right font-mono text-value-small whitespace-nowrap text-ink-body";

const RecentTable = ({ projects }: { projects: ProjectPick[] }) => (
  <table className="w-full table-fixed border-separate border-spacing-0">
    <colgroup>
      <col />
      <col className="w-17" />
      <col className="w-21" />
    </colgroup>
    <thead>
      <tr>
        <th
          scope="col"
          className={cn(HEAD_CELL, "text-left font-semibold text-ink")}
        >
          최근 7일에 기록이 있는 프로젝트
        </th>
        <th scope="col" className={cn(HEAD_CELL, SIDE_HEAD)}>
          세션
        </th>
        <th scope="col" className={cn(HEAD_CELL, SIDE_HEAD)}>
          마지막 기록
        </th>
      </tr>
    </thead>
    <tbody>
      {projects.map(({ key, name, short, folder, sessions, lastDay }) => (
        <tr key={key}>
          <th scope="row" className={cn(CELL, "text-left font-normal")}>
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface-raised font-mono text-value-small font-medium text-ink-body"
              >
                {short}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-heading text-ink">{name}</div>
                <div className="truncate font-mono text-value-small text-ink-mute">
                  {folder}
                </div>
              </div>
            </div>
          </th>
          <td className={cn(CELL, VALUE)}>{formatCount(sessions)}</td>
          <td className={cn(CELL, VALUE)}>
            {lastDay !== null && formatMonthDay(lastDay)}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);
