import { useIsFetching, useQuery } from "@tanstack/react-query";
import { CircleAlert, X } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { MissingValue } from "@/shared/model/missing-values";
import { useRetryNoteFocus } from "@/shared/model/retry-focus";
import { Dialog } from "@/shared/ui/dialog";
import { IconButton } from "@/shared/ui/icon-button";
import { Kbd } from "@/shared/ui/kbd";
import { LinkButton } from "@/shared/ui/link-button";
import { NoticeBand } from "@/shared/ui/notice-band";

import type { Overview } from "../../config/overview";
import type { AddedProject } from "../../model/added-projects";
import { useClosedNotice } from "../../model/closed-notice";
import { failureReason, unreadableListWords } from "../../model/failure-reason";
import { buildingWords, problemWords } from "../../model/index-words";
import { readFolders, unreadRuleLogWords } from "../../model/read-folders";
import type { ScreenKey, ScreenTab } from "../../model/shell-link";
import type { Unopened } from "../../model/unopened";
import { useNoticeFocus } from "../../model/use-notice-focus";
import { useParentFolders } from "../../model/use-parent-folders";
import { useUnopenedEndFocus } from "../../model/use-unopened-end-focus";
import { AppShell } from "../app-shell";
import { LetterKeySwitch } from "../letter-key-switch";
import { SessionPlaces } from "../session-places";

const MISSING_WORDS = {
  project: "프로젝트를",
  work: "작업을",
  action: "행동을",
  hook: "훅을",
  rule: "규칙을",
};

const MENU_KEY = { name: "메뉴 넓히고 줄이기", keys: ["m"] };

const INDEX_POLL_MS = 2000;

interface ProjectShellProps {
  /** 아직 받지 못했으면 `null`이다. */
  projects: AddedProject[] | null;
  currentProject: string | null;
  dashboardHref: string;
  harnessHref: string;
  /** 프로젝트를 고르지 않은 화면을 열었을 때만 준다. */
  overview?: Overview;
  /** 연 프로젝트가 없을 때만 준다. */
  unopened?: Unopened;
  tabs: ScreenTab[];
  /** 머리 띠의 오른쪽 자리다. */
  headSlot?: ReactNode;
  /** 기록에서 찾지 못해 주소에서 뺀 값이다. */
  missing: MissingValue[];
  /** 본문의 목록을 처음 받는 중이다. */
  isListPending?: boolean;
  keyGuide: KeyGuideContent;
  detail?: ComponentProps<typeof AppShell>["detail"];
  children: ReactNode;
  hrefOf: (project: string) => string;
  onDashboardOpen: () => void;
  onHarnessOpen: () => void;
  onProjectOpen: (project: string) => void;
  onTabOpen: (tab: ScreenKey) => void;
  onMissingClose: (value: MissingValue) => void;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry?: () => void;
}

export const ProjectShell = ({
  projects,
  currentProject,
  dashboardHref,
  harnessHref,
  overview,
  unopened,
  tabs,
  headSlot,
  missing,
  isListPending = false,
  keyGuide,
  detail,
  children,
  hrefOf,
  onDashboardOpen,
  onHarnessOpen,
  onProjectOpen,
  onTabOpen,
  onMissingClose,
  onListRetry,
}: ProjectShellProps) => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const status = useQuery({
    ...ruleQueries.status(),
    refetchInterval: ({ state }) =>
      state.data?.index.state === "building" && INDEX_POLL_MS,
  });
  const parentFolders = useParentFolders(projects);
  const { isProblemClosed, onProblemClose } = useClosedNotice();
  const problem =
    status.data && !isProblemClosed && problemWords(status.data.index);
  const { bandRef, mainRef, focusLeft, expectClose } = useNoticeFocus(
    [...missing, ...(problem ? ["index-problem"] : [])].join(" "),
  );
  const isListFetching =
    useIsFetching({ queryKey: dayQueries.projects().queryKey, exact: true }) >
    0;
  const { retryRef: listRetryRef, expectRetry: expectListRetry } =
    useRetryNoteFocus({
      isFetching: isListFetching,
      onReceivedFocus: focusLeft,
    });
  const { retryRef: folderRetryRef, expectRetry: expectFolderRetry } =
    useRetryNoteFocus({
      isFetching: status.isFetching,
      onReceivedFocus: focusLeft,
    });
  useUnopenedEndFocus({
    reason: unopened?.reason,
    onFocusLost: () => mainRef.current?.focus(),
  });
  const isListUnreadable = unopened?.reason === "unreadable";
  const isOpened =
    currentProject !== null ||
    (overview !== undefined && Boolean(projects?.length));
  const unreadRuleLog =
    status.data && isOpened && unreadRuleLogWords(status.data);
  const nameOf = (project: string) =>
    projects?.find(({ key }) => key === project)?.name;
  const building = status.data && buildingWords(status.data.index, nameOf);

  const failedFolders = status.isError ? undefined : null;
  const folders = status.data ? readFolders(status.data) : failedFolders;

  const closeMissing = (value: MissingValue) => {
    expectClose();
    onMissingClose(value);
  };
  const closeProblem = () => {
    expectClose();
    onProblemClose();
  };
  const retryList = () => {
    expectListRetry();
    onListRetry?.();
  };
  const retryFolders = () => {
    expectFolderRetry();
    void status.refetch();
  };
  const notices = [
    ...(isListUnreadable
      ? [
          {
            id: "unreadable",
            text: (
              <span className="flex items-center gap-2">
                <CircleAlert
                  aria-hidden
                  className="size-4 shrink-0 stroke-[1.5] text-state-blocked"
                />
                <span className="min-w-0">
                  {unreadableListWords(status.data?.projectListFile)}
                </span>
              </span>
            ),
          },
        ]
      : []),
    ...missing.map((value) => ({
      id: value,
      text: `주소의 ${MISSING_WORDS[value]} 기록에서 찾지 못했어요.`,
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
            text: "프로젝트 목록을 다시 받지 못했어요. 앞의 목록이에요.",
            action: (
              <LinkButton ref={listRetryRef} onClick={retryList}>
                다시 시도
              </LinkButton>
            ),
          },
        ]
      : []),
    ...(status.isError && isOpened
      ? [
          {
            id: "folders",
            text: `기록 폴더를 받지 못했어요. ${failureReason(status.error)}`,
            action: (
              <LinkButton ref={folderRetryRef} onClick={retryFolders}>
                다시 시도
              </LinkButton>
            ),
          },
        ]
      : []),
    ...(unreadRuleLog ? [{ id: "rule-log", text: unreadRuleLog }] : []),
    ...(isListPending && status.data?.reading
      ? [{ id: "reading", text: "읽는 중" }]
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
          projects?.map(({ key, name, short, hasRecords }) => ({
            key,
            name,
            short,
            parentFolder: parentFolders.get(key),
            hasRecords,
            href: hrefOf(key),
          })) ?? null
        }
        projectNote={unopened?.menuNote}
        isPickerLocked={isListUnreadable}
        currentProject={currentProject}
        dashboardHref={dashboardHref}
        harnessHref={harnessHref}
        overview={overview}
        title={unopened?.title}
        tabs={tabs}
        headSlot={headSlot}
        notice={
          notices.length > 0 && <NoticeBand ref={bandRef} notices={notices} />
        }
        mainRef={mainRef}
        folders={folders}
        folderSlot={projects && <SessionPlaces projects={projects} />}
        detail={detail}
        onDashboardOpen={onDashboardOpen}
        onHarnessOpen={onHarnessOpen}
        onProjectOpen={onProjectOpen}
        onTabOpen={onTabOpen}
        onKeyGuideOpen={() => setIsGuideOpen(true)}
      >
        {children}
      </AppShell>
      <KeyGuide
        {...keyGuide}
        open={isGuideOpen}
        onOpenChange={setIsGuideOpen}
      />
    </>
  );
};

interface KeyGuideContent {
  keys: { name: string; keys: string[] }[];
  /** 그 화면의 그림을 읽는 법이다. */
  legend?: ReactNode;
}

interface KeyGuideProps extends KeyGuideContent {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const KeyGuide = ({ keys, legend, open, onOpenChange }: KeyGuideProps) => (
  <Dialog
    title="키 조작"
    closeLabel="안내 닫기"
    open={open}
    onOpenChange={onOpenChange}
  >
    <ul className="flex flex-col gap-2 text-body">
      {[...keys, MENU_KEY].map(({ name, keys: caps }) => (
        <li key={name} className="flex items-center justify-between">
          {name}
          <span className="flex gap-1">
            {caps.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
    <LetterKeySwitch />
    {legend && (
      <section className="flex flex-col gap-2 border-t border-line pt-3">
        <h3 className="text-heading text-ink">그림을 읽는 법</h3>
        {legend}
      </section>
    )}
  </Dialog>
);
