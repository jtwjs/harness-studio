import { ChevronLeft, ChevronRight } from "lucide-react";

import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/icon-button";
import { Message } from "@/shared/ui/message";

import { shiftDay } from "../../model/calendar-day";
import { failureReason } from "../../model/failure-reason";
import type { Project } from "../../model/latest-project";
import type { TimelineSearch } from "../../model/timeline-search";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { DaySection } from "../day-section";
import { StageLanes } from "../stage-lanes";

interface ProjectDayProps {
  project: Project;
  /** 서버가 기록을 읽은 날이다. 이 뒤의 날은 아직 오지 않았다. */
  today: string;
  search: TimelineSearch;
}

export const ProjectDay = ({
  project: { key, lastDay },
  today,
  search,
}: ProjectDayProps) => {
  const { openDay } = useTimelineAddress();

  if (lastDay === null) {
    return (
      <Message place="page" title="이 프로젝트에 한 작업 없음" lines={[]} />
    );
  }

  const day = search.day ?? lastDay;
  const moveDay = (days: number) => openDay(key, shiftDay(day, days));

  return (
    <>
      <div className="flex items-center gap-2">
        <IconButton label="앞날" onClick={() => moveDay(-1)}>
          <ChevronLeft />
        </IconButton>
        <time dateTime={day} className="font-mono text-value text-ink">
          {day}
        </time>
        <IconButton
          label="뒷날"
          disabled={day >= today}
          onClick={() => moveDay(1)}
        >
          <ChevronRight />
        </IconButton>
      </div>
      <AsyncBoundary
        key={`${key} ${day}`}
        pendingFallback={
          <>
            <div className="h-6" />
            <div className="h-8" />
            <StageLanes isLoading />
          </>
        }
        rejectedFallback={({ error, reset }) => (
          <Message
            place="page"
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
          onDayOpen={(opened) => openDay(key, opened)}
        />
      </AsyncBoundary>
    </>
  );
};
