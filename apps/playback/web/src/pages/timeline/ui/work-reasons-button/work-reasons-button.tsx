import { useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { LinkButton } from "@/shared/ui/link-button";
import { Tooltip } from "@/shared/ui/tooltip";
import { RetryButton } from "@/shared/ui/retry-button";
import { failureReason } from "@/widgets/app-shell";

const OPEN_WORDS = "할 일과 이유 보기";
const CLOSE_WORDS = "할 일과 이유 닫기";

interface WorkReasonsButtonProps {
  project: string;
  workKey: string;
  isOpen: boolean;
  onToggle: () => void;
}

export const WorkReasonsButton = ({
  project,
  workKey,
  isOpen,
  onToggle,
}: WorkReasonsButtonProps) => (
  <AsyncBoundary
    key={workKey}
    pendingFallback={<ButtonRoom />}
    rejectedFallback={({ error, reset, isRetrying }) => (
      <ReasonsFailure error={error} isRetrying={isRetrying} onRetry={reset} />
    )}
  >
    <ReceivedButton
      project={project}
      workKey={workKey}
      isOpen={isOpen}
      onToggle={onToggle}
    />
  </AsyncBoundary>
);

const ReceivedButton = ({
  project,
  workKey,
  isOpen,
  onToggle,
}: WorkReasonsButtonProps) => {
  const retryPlace = useRetryPlace();
  const { data } = useSuspenseQuery(dayQueries.workStages(project, workKey));
  if (data.starts.length === 0) return <ButtonRoom />;

  return (
    <LinkButton
      ref={retryPlace}
      aria-expanded={isOpen}
      onClick={onToggle}
      className="shrink-0 font-medium"
    >
      {isOpen ? CLOSE_WORDS : OPEN_WORDS}
    </LinkButton>
  );
};

interface ReasonsFailureProps {
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}

const ReasonsFailure = ({
  error,
  isRetrying,
  onRetry,
}: ReasonsFailureProps) => {
  const words = `할 일과 이유를 받지 못했다. ${failureReason(error)}`;

  return (
    <div
      role="status"
      className="flex min-w-0 items-center gap-1 text-label text-ink-mute"
    >
      <Tooltip side="bottom" content={<p className="max-w-80">{words}</p>}>
        <span className="truncate">{words}</span>
      </Tooltip>
      <RetryButton
        as={LinkButton}
        isRetrying={isRetrying}
        onRetry={onRetry}
        className="shrink-0"
      />
    </div>
  );
};

/** 단추가 뜨거나 없어져도 옆의 것이 밀리지 않게 한다. */
const ButtonRoom = () => (
  <span
    aria-hidden
    className="invisible shrink-0 px-1 text-label font-medium whitespace-nowrap"
  >
    {OPEN_WORDS}
  </span>
);
