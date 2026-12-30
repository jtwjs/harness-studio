import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { failureReason } from "../../model/failure-reason";
import type { Project } from "../../model/latest-project";
import type { TimelineSearch } from "../../model/timeline-search";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { DayFrame, DayRows } from "../day-frame";
import { DaySection } from "../day-section";
import { DayStrip } from "../day-strip";
import { MapPlace } from "../mini-map";
import { StageLanes } from "../stage-lanes";

interface ProjectDayProps {
  project: Project;
  /** 서버가 기록을 읽은 날이다. 이 뒤의 날은 아직 오지 않았다. */
  today: string;
  search: TimelineSearch;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. */
  isRefreshing: boolean;
}

export const ProjectDay = ({
  project: { key, lastDay },
  today,
  search,
  isRefreshing,
}: ProjectDayProps) => {
  const { openDay } = useTimelineAddress();

  if (lastDay === null) {
    return (
      <Message place="page" title="이 프로젝트에 한 작업 없음" lines={[]} />
    );
  }

  const day = search.day ?? lastDay;

  return (
    <DayFrame
      strip={
        <DayStrip
          key={key}
          project={key}
          day={day}
          today={today}
          onDayOpen={(opened) => openDay(key, opened)}
        />
      }
    >
      <AsyncBoundary
        key={`${key} ${day}`}
        pendingFallback={
          <DayRows
            footer={
              <MapPlace>
                <div className="h-15 rounded-md bg-base-none" />
              </MapPlace>
            }
          >
            <StageLanes isLoading />
          </DayRows>
        }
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
          isRefreshing={isRefreshing}
          onDayOpen={(opened) => openDay(key, opened)}
        />
      </AsyncBoundary>
    </DayFrame>
  );
};
