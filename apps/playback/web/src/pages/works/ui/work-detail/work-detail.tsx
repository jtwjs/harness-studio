import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { dayAt, formatClock, formatMoment } from "@/entities/day";
import type { PeriodResponse, PeriodWork } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { IconButton } from "@/shared/ui/icon-button";
import { NoValue } from "@/shared/ui/no-value";

import { DEVICES, NO_RECORD } from "../../config/devices";
import {
  type DetailLine,
  detailLines,
  type RunLineContent,
} from "../../model/detail-lines";
import { workCounts } from "../../model/period-bars";
import {
  calmWords,
  countAgains,
  countFacts,
  lastWorkedDay,
  stateFact,
  workedWords,
} from "../../model/work-facts";
import { DeviceCount } from "../device-count";
import { JudgedLine } from "../judged-line";

const TICK_X = 4;
const MOST_TICKS = 4;

interface WorkDetailProps {
  period: PeriodResponse;
  work: PeriodWork;
  onClose: () => void;
}

export const WorkDetail = ({ period, work, onClose }: WorkDetailProps) => {
  const { project, days, lastDay, recordedFrom } = period;
  const counts = workCounts(work, recordedFrom);
  const agains = countAgains(work);
  const state = stateFact(work);
  const lines = detailLines(work);

  const timeOf = (line: DetailLine) => (
    <Link
      to="/p/$project/timeline"
      params={{ project }}
      search={{
        day: dayAt(line.atMs),
        work: work.key,
        ...(line.kind === "run" ? { action: line.call } : { at: line.atMs }),
      }}
      className="font-mono text-value-small whitespace-nowrap text-ink-mute underline decoration-1 underline-offset-3 hover:text-ink hover:decoration-2"
    >
      {days === 1 ? formatClock(line.atMs) : formatMoment(line.atMs)}
    </Link>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-line px-4 pt-4 pb-3 text-label">
        <div className="flex items-center gap-2">
          <h2
            title={work.name}
            className="min-w-0 truncate text-title text-ink"
          >
            {work.name}
          </h2>
          <IconButton
            label="닫기"
            onClick={onClose}
            className="ml-auto shrink-0 border-transparent"
          >
            <X />
          </IconButton>
        </div>
        {work.track !== null && (
          <p className="truncate font-mono text-value-small text-ink-mute">
            {work.track}
          </p>
        )}
        <div className="flex items-start gap-3 pt-2">
          <p className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-x-2">
            <span className="font-mono text-value-small whitespace-nowrap text-ink">
              {workedWords(work)}
            </span>
            {work.continuesBefore && (
              <span className="text-ink-mute">앞날에서 이어짐</span>
            )}
            {work.continuesAfter && (
              <span className="text-ink-mute">뒷날로 이어짐</span>
            )}
          </p>
          <Link
            to="/p/$project/timeline"
            params={{ project }}
            search={{ day: lastWorkedDay(work, lastDay), work: work.key }}
            className="flex h-6 shrink-0 items-center text-ink underline decoration-1 underline-offset-3 hover:decoration-2"
          >
            타임라인에서 보기
          </Link>
        </div>
        <p className="flex min-h-6 flex-wrap items-center gap-x-1">
          {state.words}
          {state.isGuess && <span className="text-ink-mute">추정</span>}
          {countFacts(work).map((fact) => (
            <span key={fact}>{`· ${fact}`}</span>
          ))}
        </p>
        <div className="flex flex-wrap items-center gap-x-3">
          {DEVICES.map((device) => (
            <div key={device} className="flex items-center gap-3">
              <DeviceCount device={device} count={counts[device]} />
              {device === "hook" && agains > 0 && (
                <span className="font-semibold text-ink">
                  {`또 막힘 ${formatCount(agains)}번`}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      {lines.length === 0 ? (
        <p className="px-4 py-3 text-label">
          {calmWords(counts) ?? <NoValue>{NO_RECORD}</NoValue>}
        </p>
      ) : (
        <ul className="steady-scrollbar min-h-0 flex-1 overflow-y-auto">
          {lines.map((line) =>
            line.kind === "run" ? (
              <RunLine key={line.key} line={line} time={timeOf(line)} />
            ) : (
              <JudgedLine key={line.key} line={line} time={timeOf(line)} />
            ),
          )}
        </ul>
      )}
    </div>
  );
};

interface RunLineProps {
  line: RunLineContent;
  time: ReactNode;
}

const RunLine = ({ line, time }: RunLineProps) => (
  <li className="grid grid-cols-[auto_1rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 border-b border-line px-4 py-3 text-label">
    {time}
    <svg aria-hidden width={16} height={16} shapeRendering="crispEdges">
      {Array.from({ length: Math.min(line.count, MOST_TICKS) }, (_, index) => (
        <rect
          key={index}
          x={index * TICK_X}
          y={2}
          width={2}
          height={12}
          className="fill-device-hook"
        />
      ))}
    </svg>
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="font-mono text-value font-semibold wrap-anywhere text-ink">
        {line.hook}
      </span>
      <span className="text-ink-mute">{line.note}</span>
    </span>
    <span className="col-start-3 flex flex-wrap gap-x-2">
      {line.blocks.map(({ words, isAgain }, index) => (
        <span key={index} className="flex gap-2">
          <span className={cn(isAgain && "font-semibold text-ink")}>
            {words}
          </span>
          <span className="text-ink-mute">→</span>
        </span>
      ))}
      <span>{line.end}</span>
    </span>
  </li>
);
