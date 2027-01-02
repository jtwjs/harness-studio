import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useId } from "react";

import { projectFill } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { DashboardResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import {
  type ActivityBar,
  activityBars,
  type ActivityLine,
  activityLines,
} from "../../model/activity-plot";
import {
  activityNote,
  barWords,
  tableCellWords,
  readPercent,
} from "../../model/activity-words";
import { hasNoRecord, isUnreadable } from "../../model/project-card";
import { ActivityPlot } from "../activity-plot";
import { ShareBar } from "../share-bar";
import { UnreadMark } from "../unread-mark";

interface ProjectActivityProps {
  dashboard: DashboardResponse;
}

export const ProjectActivity = ({ dashboard }: ProjectActivityProps) => {
  const { projects, totals } = dashboard;
  if ("none" in totals.bars) {
    return (
      <ActivityBox>
        <Counting />
      </ActivityBox>
    );
  }
  if (projects.every(hasNoRecord)) {
    return (
      <ActivityBox>
        <InsteadOfPlot>
          <p className="text-body font-medium text-ink">
            이 기간의 기록이 없어요
          </p>
          <p className="text-label text-ink-mute">
            기간을 바꾸면 다른 날의 기록을 볼 수 있어요
          </p>
        </InsteadOfPlot>
      </ActivityBox>
    );
  }
  if (projects.every(isUnreadable)) {
    return (
      <ActivityBox>
        <InsteadOfPlot>
          <UnreadMark />
        </InsteadOfPlot>
      </ActivityBox>
    );
  }

  return <CountedActivity dashboard={dashboard} barTotals={totals.bars} />;
};

interface CountedActivityProps extends ProjectActivityProps {
  barTotals: number[];
}

const CountedActivity = ({ dashboard, barTotals }: CountedActivityProps) => {
  const { days, projects } = dashboard;
  const bars = activityBars(dashboard, barTotals);
  const lines = activityLines(dashboard);
  const isSingleProject = projects.length === 1;

  return (
    <ActivityBox
      note={activityNote(dashboard, { bars, hasLines: !isSingleProject })}
      legend={lines.length > 0 && <Legend lines={lines} />}
    >
      <ActivityPlot
        bars={bars}
        lines={lines}
        days={days}
        isSingleProject={isSingleProject}
      />
      <ActivityTable bars={bars} lines={lines} days={days} />
    </ActivityBox>
  );
};

interface ActivityBoxProps {
  note?: string;
  legend?: ReactNode;
  children: ReactNode;
}

const ActivityBox = ({ note, legend, children }: ActivityBoxProps) => {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="relative flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-2"
    >
      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-heading text-ink">
          활동
        </h2>
        {note && <p className="text-label text-ink-mute">{note}</p>}
        {legend && <div className="ml-auto">{legend}</div>}
      </div>
      {children}
    </section>
  );
};

const InsteadOfPlot = ({ children }: { children: ReactNode }) => (
  <div className="flex h-41 flex-col items-center justify-center gap-1 text-center">
    {children}
  </div>
);

const Counting = () => {
  const { data: status } = useQuery(ruleQueries.status());
  const percent = readPercent(status?.index);

  return (
    <div className="flex h-41 flex-col items-center justify-center gap-2 text-center">
      <p role="status" className="text-body font-medium text-ink">
        세션 기록을 집계하고 있어요
      </p>
      <ShareBar
        share={(percent ?? 0) / 100}
        fillClassName="bg-line-control"
        className="w-60"
      />
      <p className="text-label text-ink-mute">
        {percent !== null && `${percent}% · `}
        끝나면 저절로 나와요
      </p>
    </div>
  );
};

const Legend = ({ lines }: { lines: ActivityLine[] }) => (
  <ul aria-label="프로젝트별 행동" className="flex flex-wrap gap-x-3 gap-y-1">
    {lines.map(({ key, name, colorIndex, total }) => (
      <li key={key} className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={cn("h-0.75 w-3.5 shrink-0", projectFill(colorIndex))}
        />
        <span
          title={name}
          className="max-w-35 truncate text-label text-ink-body"
        >
          {name}
        </span>
        <span className="font-mono text-value-small font-semibold text-ink">
          {formatCount(total)}
        </span>
      </li>
    ))}
  </ul>
);

interface ActivityTableProps extends Pick<DashboardResponse, "days"> {
  bars: ActivityBar[];
  lines: ActivityLine[];
}

const ActivityTable = ({ bars, lines, days }: ActivityTableProps) => (
  <div className="sr-only">
    <table>
      <caption>칸마다의 행동</caption>
      <thead>
        <tr>
          <th scope="col">{days === 1 ? "시간" : "날"}</th>
          <th scope="col">합계</th>
          {lines.map(({ key, name }) => (
            <th key={key} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {bars.map((bar, index) => (
          <tr key={bar.startMs}>
            <th scope="row">{barWords(bar, days)}</th>
            <td>{tableCellWords(bar, bar.total)}</td>
            {lines.map(({ key, barCounts }) => (
              <td key={key}>{tableCellWords(bar, barCounts[index])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
