import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";

import { ruleQueries } from "@/entities/rule";
import { Dialog } from "@/shared/ui/dialog";
import { IconButton } from "@/shared/ui/icon-button";
import { Kbd } from "@/shared/ui/kbd";
import { LinkButton } from "@/shared/ui/link-button";
import { NoticeBand } from "@/shared/ui/notice-band";
import { AppShell } from "@/widgets/app-shell";

import { useClosedNotice } from "../../model/closed-notice";
import { failureReason } from "../../model/failure-reason";
import { buildingWords, problemWords } from "../../model/index-words";
import type { Project } from "../../model/latest-project";
import type { MissingValue } from "../../model/missing-values";
import { readFolders } from "../../model/read-folders";
import { useNoticeFocus } from "../../model/use-notice-focus";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { LegendEntry } from "../legend-entry";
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
  detail?: ComponentProps<typeof AppShell>["detail"];
  children: ReactNode;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry?: () => void;
}

export const TimelineShell = ({
  projects,
  current,
  title,
  detail,
  children,
  onListRetry,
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

  const failedFolders = status.isError ? undefined : null;
  const folders = status.data ? readFolders(status.data) : failedFolders;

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
    ...(onListRetry
      ? [
          {
            id: "stale",
            text: "프로젝트 목록을 다시 받지 못했다. 앞의 목록이다",
            action: <LinkButton onClick={onListRetry}>다시 시도</LinkButton>,
          },
        ]
      : []),
    ...(status.isError && current !== null
      ? [
          {
            id: "folders",
            text: `읽은 폴더를 받지 못했다. ${failureReason(status.error)}`,
            action: (
              <LinkButton onClick={() => void status.refetch()}>
                다시 시도
              </LinkButton>
            ),
          },
        ]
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
        folders={folders}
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

const KEYS = [
  { name: "다음 단추로 옮기기", keys: ["Tab"] },
  { name: "초점이 있는 것 누르기", keys: ["Enter"] },
  { name: "앞뒤 행동으로 옮기기", keys: ["←", "→"] },
  { name: "앞뒤 막힘으로 옮기기", keys: ["↑", "↓"] },
  { name: "상세 열기", keys: ["Enter"] },
  { name: "상세나 창 닫기", keys: ["Esc"] },
];

interface KeyGuideProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const KeyGuide = ({ open, onOpenChange }: KeyGuideProps) => (
  <Dialog
    title="키 조작"
    closeLabel="안내 닫기"
    open={open}
    onOpenChange={onOpenChange}
  >
    <ul className="flex flex-col gap-2 text-body">
      {KEYS.map(({ name, keys }) => (
        <li key={name} className="flex items-center justify-between">
          {name}
          <span className="flex gap-1">
            {keys.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
    <section className="flex flex-col gap-2 border-t border-line pt-3">
      <h3 className="text-heading text-ink">그림을 읽는 법</h3>
      <ul className="flex flex-col gap-2 text-body">
        <li>
          <LegendEntry kind="length" />
        </li>
        <li>
          <LegendEntry kind="again" />
        </li>
        <li>
          <LegendEntry kind="commit" />
        </li>
        <li>
          <LegendEntry kind="merged" />
        </li>
      </ul>
    </section>
  </Dialog>
);
