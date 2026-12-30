import { useState } from "react";

import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { failureReason } from "../../model/failure-reason";
import type { Project } from "../../model/latest-project";
import { ALL_WORKS, type TimelineSearch } from "../../model/timeline-search";
import { useOpenedView } from "../../model/use-opened-view";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { useWorkStages } from "../../model/use-work-stages";
import { type NextDay, spreadWork } from "../../model/work-days";
import { DayFrame } from "../day-frame";
import { DaySection } from "../day-section";
import { DayStrip } from "../day-strip";
import { WaitingDay } from "../waiting-day";
import { WorkReasons } from "../work-reasons";
import { WorkReasonsButton } from "../work-reasons-button";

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
  const [isReasonsOpen, setIsReasonsOpen] = useState(false);
  /** 이어짐 칸으로 연 날이다. 그 날의 바닥으로 초점을 보내면 `null`이다. */
  const [seamDay, setSeamDay] = useState<string | null>(null);
  const { openDay } = useTimelineAddress();
  const day = search.day ?? lastDay ?? today;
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

/** 하루를 받기 전에는 주소에 적힌 작업만 안다. */
const addressWork = ({ work }: TimelineSearch): string | null =>
  work === undefined || work === ALL_WORKS ? null : work;
