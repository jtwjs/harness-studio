import { useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import type { DayAction } from "@/shared/api";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { RetryNote } from "@/shared/ui/retry-note";

import { stageEvidence } from "../../model/stage-evidence";

interface StageEvidenceProps {
  project: string;
  action: DayAction;
}

export const StageEvidence = ({ project, action }: StageEvidenceProps) => (
  <AsyncBoundary
    key={action.work}
    pendingFallback={<div aria-hidden className="h-8" />}
    rejectedFallback={({ reset, isRetrying }) => (
      <RetryNote
        title="단계를 적은 기록을 받지 못했다"
        isRetrying={isRetrying}
        onRetry={reset}
      />
    )}
  >
    <EvidenceLines project={project} action={action} />
  </AsyncBoundary>
);

const EvidenceLines = ({ project, action }: StageEvidenceProps) => {
  const retryPlace = useRetryPlace();
  const { data } = useSuspenseQuery(
    dayQueries.workStages(project, action.work),
  );

  return (
    <div ref={retryPlace} tabIndex={-1} className="outline-none">
      {stageEvidence(data.starts, action).map((line) => (
        <p key={line} className="text-label">
          {line}
        </p>
      ))}
    </div>
  );
};
