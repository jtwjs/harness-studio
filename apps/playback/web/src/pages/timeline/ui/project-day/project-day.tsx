import { type ReactNode, useState } from "react";

import { formatMoment, STAGE_WORDS } from "@/entities/day";
import type { WorkStagesResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tooltip } from "@/shared/ui/tooltip";
import { SHELL_BLEED } from "@/widgets/app-shell";

import { STAGE_TONES } from "../../config/stage-tones";
import { failureReason } from "../../model/failure-reason";
import type { Project } from "../../model/latest-project";
import {
  explainReason,
  listStageReasons,
  type StageReason,
} from "../../model/stage-reasons";
import { addressWork, type TimelineSearch } from "../../model/timeline-search";
import { useOpenedView } from "../../model/use-opened-view";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { useWorkStages } from "../../model/use-work-stages";
import { type NextDay, spreadWork } from "../../model/work-days";
import { DaySection } from "../day-section";
import { DayStrip } from "../day-strip";
import { WaitingDay } from "../waiting-day";
import { WorkReasonsButton } from "../work-reasons-button";

interface ProjectDayProps {
  project: Project;
  /** 연 날이다. */
  day: string;
  /** 서버가 기록을 읽은 날이다. 이 뒤의 날은 아직 오지 않았다. */
  today: string;
  search: TimelineSearch;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. */
  isRefreshing: boolean;
}

export const ProjectDay = ({
  project: { key, lastDay },
  day,
  today,
  search,
  isRefreshing,
}: ProjectDayProps) => {
  const [isReasonsOpen, setIsReasonsOpen] = useState(false);
  /** 이어짐 칸으로 연 날이다. 그 날의 바닥으로 초점을 보내면 `null`이다. */
  const [seamDay, setSeamDay] = useState<string | null>(null);
  const { openDay } = useTimelineAddress();
  const opened = useOpenedView({ project: key, day, search });
  const workKey = opened ? opened.workKey : addressWork(search);
  const received = useWorkStages({ project: key, workKey });

  if (lastDay === null) {
    return (
      <Message place="page" title="이 프로젝트에 한 작업 없음" lines={[]} />
    );
  }

  const openNextDay = (next: NextDay) => {
    setSeamDay(next.day);
    openDay(key, next.day, { work: workKey ?? undefined, at: next.atMs });
  };
  const workDays =
    received.state === "received" ? spreadWork(received.stages, day) : null;
  const reasons = isReasonsOpen && (
    <>
      {received.state === "waiting" && <WorkReasons starts={null} />}
      {received.state === "received" && (
        <WorkReasons starts={received.stages.starts} />
      )}
    </>
  );

  return (
    <DayFrame
      strip={
        <DayStrip
          project={key}
          day={day}
          today={today}
          workDays={workDays?.days ?? []}
          onDayOpen={(next) => openDay(key, next)}
        />
      }
    >
      <AsyncBoundary
        key={day}
        pendingFallback={<WaitingDay panel={reasons} />}
        rejectedFallback={({ error, reset }) => (
          <Message
            place="page"
            className="col-span-full"
            title="이 날의 기록을 받지 못했다"
            lines={[failureReason(error)]}
            action={<Button onClick={reset}>다시 시도</Button>}
          />
        )}
      >
        <DaySection
          project={key}
          day={day}
          lastDay={lastDay}
          search={search}
          opened={opened}
          workDays={workDays}
          reasonsButton={
            workKey !== null && (
              <WorkReasonsButton
                project={key}
                workKey={workKey}
                isOpen={isReasonsOpen}
                onToggle={() => setIsReasonsOpen(!isReasonsOpen)}
              />
            )
          }
          reasons={reasons}
          isRefreshing={isRefreshing}
          isFloorAsked={seamDay === day}
          onDayOpen={(next) => openDay(key, next)}
          onNextDayOpen={openNextDay}
          onFloorFocus={() => setSeamDay(null)}
        />
      </AsyncBoundary>
    </DayFrame>
  );
};

interface DayFrameProps {
  strip: ReactNode;
  /** `DayRows`나 폭을 다 쓰는 것 하나다. */
  children: ReactNode;
}

const DayFrame = ({ strip, children }: DayFrameProps) => (
  <div className="@container -mb-3 flex flex-1 flex-col">
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_minmax(--spacing(28),max-content)] grid-rows-[auto_auto_1fr] gap-3 @one-row:grid-cols-[minmax(0,--spacing(120))_minmax(--spacing(28),max-content)_minmax(--spacing(122),1fr)] @one-row:grid-rows-[auto_1fr] @one-row:has-data-long-span:grid-cols-[minmax(0,--spacing(120))_minmax(--spacing(28),max-content)_minmax(--spacing(148),1fr)] @named-counts:grid-cols-[minmax(0,--spacing(120))_minmax(--spacing(52),max-content)_minmax(--spacing(122),1fr)] @named-counts:has-data-long-span:grid-cols-[minmax(0,--spacing(120))_minmax(--spacing(52),max-content)_minmax(--spacing(180),1fr)]">
      {strip}
      {children}
    </div>
  </div>
);

const REASONS_FRAME = cn("border-t border-line bg-surface", SHELL_BLEED);

interface WorkReasonsProps {
  /** 받는 중이면 `null`이다. */
  starts: WorkStagesResponse["starts"] | null;
}

const WorkReasons = ({ starts }: WorkReasonsProps) => {
  if (starts === null) {
    return (
      <div aria-hidden className={cn(REASONS_FRAME, "h-22.75 px-3 py-2")}>
        <Skeleton width={200} />
      </div>
    );
  }
  if (starts.length === 0) return null;

  return (
    <section
      aria-label="할 일과 이유"
      className={cn(REASONS_FRAME, "overflow-hidden")}
    >
      <ul className="-mt-px -ml-px grid grid-cols-[repeat(auto-fit,minmax(--spacing(55),1fr))] wide:grid-cols-[repeat(auto-fit,minmax(--spacing(57),1fr))]">
        {listStageReasons(starts).map((reason) => (
          <Reason key={reason.stage} reason={reason} />
        ))}
      </ul>
    </section>
  );
};

const Reason = ({
  reason: { stage, firstMs, againMs, todo, why },
}: {
  reason: StageReason;
}) => (
  <li className="min-w-0 border-t border-l border-line py-2 pr-1 pl-2 text-label wide:pl-3">
    <p className="flex h-5 items-center gap-1.5 font-semibold text-ink">
      <span
        className={cn(
          "size-2.5 shrink-0 rounded-xs border",
          STAGE_TONES[stage].dot,
        )}
      />
      {STAGE_WORDS[stage]}
    </p>
    <p className="flex h-4.5 items-center gap-1 whitespace-nowrap text-ink-mute wide:gap-2">
      {againMs === null ? (
        <Moment atMs={firstMs} isLatest />
      ) : (
        <>
          <span>
            처음 <Moment atMs={firstMs} />
          </span>
          <span>
            다시 <Moment atMs={againMs} isLatest />
          </span>
        </>
      )}
    </p>
    <Line name="할 일" text={todo} className="font-medium text-ink" />
    <Line name="이유" text={why} className="text-ink-body" />
  </li>
);

const Moment = ({
  atMs,
  isLatest = false,
}: {
  atMs: number;
  isLatest?: boolean;
}) => (
  <span className={cn("font-mono text-value-small", isLatest && "text-ink")}>
    {formatMoment(atMs)}
  </span>
);

const Line = ({
  name,
  text,
  className,
}: {
  name: string;
  text: string;
  className: string;
}) => (
  <p className="flex h-4.5 items-center gap-1">
    <span className="w-7 shrink-0 text-ink-mute">{name}</span>
    <Tooltip
      side="top"
      content={
        <p className="max-w-80 wrap-anywhere text-ink">{explainReason(text)}</p>
      }
    >
      <span className={cn("truncate", className)}>{text}</span>
    </Tooltip>
  </p>
);
