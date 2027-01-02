import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";

import { addedProjects } from "../../model/added-projects";
import {
  failureReason,
  isListFileUnreadable,
  isServerSilent,
} from "../../model/failure-reason";
import {
  type ListedProjects,
  listedProjects,
} from "../../model/listed-projects";
import { EmptyProjects } from "../empty-projects";
import { FirstPick, PendingFirstPick } from "../first-pick";
import { NotAdded } from "../not-added";
import { UnreadableList } from "../unreadable-list";

interface ProjectListGateProps {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  /** 받는 동안의 본문이다. */
  pendingBody: ReactNode;
  children: (listed: ListedProjects) => ReactNode;
}

/** 프로젝트가 하나라도 있는 목록을 받은 뒤에 `children`을 그린다. 주소의 프로젝트를 추가하지 않았으면 그리지 않고 알린다. 껍데기 안에 둔다. */
export const ProjectListGate = (props: ProjectListGateProps) => (
  <AsyncBoundary
    pendingFallback={props.pendingBody}
    rejectedFallback={({ error, reset, isRetrying }) =>
      isListFileUnreadable(error) ? (
        <UnreadableList isRetrying={isRetrying} onRetry={reset} />
      ) : (
        <LoadFailure
          title="프로젝트 목록을 받지 못했어요"
          error={error}
          isRetrying={isRetrying}
          onRetry={reset}
        />
      )
    }
  >
    <ReceivedList {...props} />
  </AsyncBoundary>
);

const ReceivedList = ({
  project,
  pendingBody,
  children,
}: ProjectListGateProps) => {
  const { data, dataUpdatedAt, error, isFetching, refetch } = useSuspenseQuery(
    dayQueries.projects(),
  );
  const found = useQuery({ ...dayQueries.found(), enabled: false });
  if (error && isListFileUnreadable(error)) {
    return (
      <UnreadableList
        isRetrying={isFetching}
        onRetry={() => void refetch({ cancelRefetch: false })}
      />
    );
  }

  const listed = listedProjects(data, project);
  const isAdded = addedProjects({
    list: { data, dataUpdatedAt },
    found,
  }).some(({ key }) => key === project);

  if (listed && (project === null || (isAdded && listed.opened))) {
    return children(listed);
  }

  const isFirstPickLikely = listed === null && project === null;

  return (
    <AsyncBoundary
      pendingFallback={isFirstPickLikely ? <PendingFirstPick /> : pendingBody}
      rejectedFallback={({ error, reset, isRetrying }) => (
        <LoadFailure
          title="찾은 프로젝트를 받지 못했어요"
          error={error}
          isRetrying={isRetrying}
          onRetry={reset}
        />
      )}
    >
      <UnopenedBody
        project={project}
        isAdded={isAdded}
        listed={listed}
        pendingBody={pendingBody}
      >
        {children}
      </UnopenedBody>
    </AsyncBoundary>
  );
};

interface UnopenedBodyProps extends ProjectListGateProps {
  /** 방금 추가해 `listed`에는 아직 없을 수 있다. */
  isAdded: boolean;
  /** 추가한 것이 하나도 없으면 `null`이다. */
  listed: ListedProjects | null;
}

const UnopenedBody = ({
  project,
  isAdded,
  listed,
  pendingBody,
  children,
}: UnopenedBodyProps) => {
  const { data } = useSuspenseQuery(dayQueries.found());
  const refreshStatus = useRefreshStatus();
  useChangeEvents({
    project: null,
    queryKey: dayQueries.found().queryKey,
    onListChanged: refreshStatus,
  });

  if (isAdded) return pendingBody;

  const notAdded = data.projects.find(({ key }) => key === project);
  if (notAdded) return <NotAdded key={notAdded.key} project={notAdded} />;
  if (listed) return children(listed);
  if (data.projects.length > 0) return <FirstPick found={data} />;

  return (
    <AsyncBoundary
      pendingFallback={pendingBody}
      rejectedFallback={({ error, reset, isRetrying }) => (
        <LoadFailure
          title="기록 폴더를 받지 못했어요"
          error={error}
          isRetrying={isRetrying}
          onRetry={reset}
        />
      )}
    >
      <EmptyProjects />
    </AsyncBoundary>
  );
};

interface LoadFailureProps {
  /** 서버가 답은 했을 때의 제목이다. */
  title: string;
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}

const LoadFailure = ({
  title,
  error,
  isRetrying,
  onRetry,
}: LoadFailureProps) => (
  <Message
    place="page"
    title={isServerSilent(error) ? "서버에 닿지 못했어요" : title}
    lines={[failureReason(error)]}
    action={<RetryButton isRetrying={isRetrying} onRetry={onRetry} />}
  />
);
