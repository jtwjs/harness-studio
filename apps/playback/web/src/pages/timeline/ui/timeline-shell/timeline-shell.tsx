import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";

import { ruleQueries } from "@/entities/rule";
import { IconButton } from "@/shared/ui/icon-button";
import { NoticeBand } from "@/shared/ui/notice-band";
import { AppShell } from "@/widgets/app-shell";

import { useClosedNotice } from "../../model/closed-notice";
import { buildingWords, problemWords } from "../../model/index-words";
import type { Project } from "../../model/latest-project";
import type { MissingValue } from "../../model/missing-values";
import { readFolders } from "../../model/read-folders";
import { useNoticeFocus } from "../../model/use-notice-focus";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { KeyGuide } from "../key-guide";
import { SessionPlaces } from "../session-places";

const MISSING_WORDS = {
  project: "프로젝트를",
  work: "작업을",
  action: "행동을",
};

const INDEX_POLL_MS = 2000;

interface TimelineShellProps {
  /** 아직 받지 못했으면 `null`이다. */
  projects: Project[] | null;
  current: string | null;
  /** 연 프로젝트가 없을 때의 화면 이름이다. */
  title?: string;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중이다. */
  isStale?: boolean;
  detail?: ComponentProps<typeof AppShell>["detail"];
  children: ReactNode;
}

export const TimelineShell = ({
  projects,
  current,
  title,
  isStale = false,
  detail,
  children,
}: TimelineShellProps) => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const { missing, hrefOf, openProject, dismissMissing } = useTimelineAddress();
  const status = useQuery({
    ...ruleQueries.status(),
    refetchInterval: ({ state }) =>
      state.data?.index.state === "building" && INDEX_POLL_MS,
  });
  const { isProblemClosed, onProblemClose } = useClosedNotice();
  const problem =
    status.data && !isProblemClosed && problemWords(status.data.index);
  const { bandRef, mainRef, expectClose } = useNoticeFocus(
    [...missing, ...(problem ? ["index-problem"] : [])].join(" "),
  );
  const building = status.data && buildingWords(status.data.index);

  const closeMissing = (value: MissingValue) => {
    expectClose();
    dismissMissing(value);
  };
  const closeProblem = () => {
    expectClose();
    onProblemClose();
  };
  const notices = [
    ...missing.map((value) => ({
      id: value,
      text: `주소의 ${MISSING_WORDS[value]} 기록에서 찾지 못했다`,
      action: (
        <IconButton label="알림 닫기" onClick={() => closeMissing(value)}>
          <X />
        </IconButton>
      ),
    })),
    ...(isStale
      ? [
          {
            id: "stale",
            text: "프로젝트 목록을 다시 받지 못했다. 앞의 목록이다",
          },
        ]
      : []),
    ...(status.isError && current !== null
      ? [{ id: "folders", text: "읽은 폴더를 받지 못했다" }]
      : []),
    ...(building
      ? [
          {
            id: "index-building",
            // 화면 낭독기가 수가 바뀔 때마다 다시 읽지 않게 한다.
            text: <span aria-live="off">{building}</span>,
          },
        ]
      : []),
    ...(problem
      ? [
          {
            id: "index-problem",
            text: problem,
            action: (
              <IconButton label="알림 닫기" onClick={closeProblem}>
                <X />
              </IconButton>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <AppShell
        projects={
          projects?.map(({ key, name, short }) => ({
            key,
            name,
            short,
            href: hrefOf(key),
          })) ?? null
        }
        currentProject={current}
        title={title}
        tabs={
          current === null
            ? []
            : [
                {
                  key: "timeline",
                  name: "타임라인",
                  href: hrefOf(current),
                  isCurrent: true,
                },
              ]
        }
        notice={
          notices.length > 0 && <NoticeBand ref={bandRef} notices={notices} />
        }
        mainRef={mainRef}
        folders={status.data ? readFolders(status.data) : null}
        folderSlot={projects && <SessionPlaces projects={projects} />}
        detail={detail}
        onProjectOpen={openProject}
        onTabOpen={() => current !== null && openProject(current)}
        onKeyGuideOpen={() => setIsGuideOpen(true)}
      >
        {children}
      </AppShell>
      <KeyGuide open={isGuideOpen} onOpenChange={setIsGuideOpen} />
    </>
  );
};
