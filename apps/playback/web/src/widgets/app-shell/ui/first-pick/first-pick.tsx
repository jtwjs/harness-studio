import { useQuery } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";

import { formatMonthDay, recentProjects } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import { useChangeAdded } from "@/features/project-pick";
import type { FoundProjectsResponse, ProjectPick } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { Button } from "@/shared/ui/button";

import { firstPickWords } from "../../model/first-pick-words";
import { useShellWindows } from "../../model/shell-windows";
import { BodyGuide } from "../body-guide";
import { SaveFailureReason } from "../save-failure-reason";

/** 추가한 프로젝트가 없고 찾은 것은 있을 때의 본문이다. */
export const FirstPick = ({ found }: { found: FoundProjectsResponse }) => {
  const { openPicker } = useShellWindows();
  const { isSaving, error, change } = useChangeAdded();
  // 상태는 껍데기가 받고, 여기서는 받은 것을 읽기만 한다.
  const status = useQuery({ ...ruleQueries.status(), enabled: false });
  const recent = recentProjects(found);
  const words = firstPickWords({ recent, found: found.projects.length });
  const hasRecent = recent.length > 0;
  const lockedLook = isSaving && "bg-line aria-disabled:bg-line";

  const addRecent = () =>
    change({ add: recent.map(({ key }) => key), remove: [] });

  return (
    <BodyGuide look="card" title="볼 프로젝트 고르기" text={words.text}>
      {hasRecent && <RecentTable projects={recent} />}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {hasRecent && (
            <Button
              variant="primary"
              aria-disabled={isSaving}
              onClick={addRecent}
              className={cn("max-w-full", lockedLook)}
            >
              <span className="truncate">
                {isSaving ? "저장하는 중" : words.addRecent}
              </span>
            </Button>
          )}
          <Button
            variant={hasRecent ? "secondary" : "primary"}
            aria-disabled={isSaving}
            onClick={isSaving ? undefined : openPicker}
            className={cn(lockedLook)}
          >
            {words.choose}
          </Button>
        </div>
        {error && (
          <div role="alert" className="flex gap-1 text-label text-ink">
            <CircleAlert
              aria-hidden
              className="mt-0.5 size-3 shrink-0 text-state-blocked"
            />
            <span className="min-w-0 wrap-anywhere">
              <span className="font-medium">저장하지 못했어요.</span>{" "}
              <SaveFailureReason
                error={error}
                listFile={status.data?.projectListFile}
              />
            </span>
          </div>
        )}
      </div>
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
