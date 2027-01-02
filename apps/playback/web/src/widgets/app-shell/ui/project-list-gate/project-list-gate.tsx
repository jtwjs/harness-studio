import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { dayQueries } from "@/entities/day";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";

import { failureReason, isServerSilent } from "../../model/failure-reason";
import {
  type ListedProjects,
  listedProjects,
} from "../../model/listed-projects";
import { EmptyProjects } from "../empty-projects";

interface ProjectListGateProps {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  /** 받는 동안의 본문이다. */
  pendingBody: ReactNode;
  children: (listed: ListedProjects) => ReactNode;
}

/** 프로젝트가 하나라도 있는 목록을 받은 뒤에 `children`을 그린다. 껍데기 안에 둔다. */
export const ProjectListGate = (props: ProjectListGateProps) => (
  <AsyncBoundary
    pendingFallback={props.pendingBody}
    rejectedFallback={({ error, reset, isRetrying }) => (
      <LoadFailure
        title="프로젝트 목록을 받지 못했다"
        error={error}
        isRetrying={isRetrying}
        onRetry={reset}
      />
    )}
  >
    <ReceivedList {...props} />
  </AsyncBoundary>
);

const ReceivedList = ({
  project,
  pendingBody,
  children,
}: ProjectListGateProps) => {
  const { data } = useSuspenseQuery(dayQueries.projects());
  const listed = listedProjects(data, project);

  if (listed) return children(listed);

  return (
    <AsyncBoundary
      pendingFallback={pendingBody}
      rejectedFallback={({ error, reset, isRetrying }) => (
        <LoadFailure
          title="기록 폴더를 받지 못했다"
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
    title={isServerSilent(error) ? "서버에 닿지 못했다" : title}
    lines={[failureReason(error)]}
    action={<RetryButton isRetrying={isRetrying} onRetry={onRetry} />}
  />
);
