import { useSuspenseQuery } from "@tanstack/react-query";
import { useId } from "react";

import { dayQueries } from "@/entities/day";
import type { ActionWords, DayAction } from "@/shared/api";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { RetryNote } from "@/shared/ui/retry-note";
import { Skeleton } from "@/shared/ui/skeleton";
import { failureReason } from "@/widgets/app-shell";

import { togetherWords } from "../../model/source-words";
import { reasonOfAction, stagelessWords } from "../../model/stage-reasons";
import type { Answer } from "../../model/use-action-text";
import { FoldableText } from "../foldable-text";

interface ActionReasonProps {
  project: string;
  action: DayAction;
  text: Answer<ActionWords>;
}

export const ActionReason = ({ project, action, text }: ActionReasonProps) => {
  const titleId = useId();
  const stageless = stagelessWords(action);

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 border-t border-line pt-2"
    >
      <h3 id={titleId} className="flex h-7 items-center text-heading text-ink">
        왜
      </h3>
      <SpeechPart key={action.call} text={text} />
      {stageless === null ? (
        <AsyncBoundary
          key={action.work}
          pendingFallback={<Skeleton width={200} />}
          rejectedFallback={({ error, reset, isRetrying }) => (
            <RetryNote
              title="할 일과 이유를 받지 못했다"
              reason={failureReason(error)}
              isRetrying={isRetrying}
              onRetry={reset}
            />
          )}
        >
          <StageReasonPart project={project} action={action} />
        </AsyncBoundary>
      ) : (
        <MuteNote>{stageless}</MuteNote>
      )}
      {text.state === "received" && text.data.speech === null && (
        <MuteNote>이 행동에 붙은 말이 없다</MuteNote>
      )}
    </section>
  );
};

const SpeechPart = ({ text }: Pick<ActionReasonProps, "text">) => {
  if (text.state === "waiting") return <Skeleton width={200} />;
  if (text.state === "failed") {
    return <MuteNote>말을 받지 못했다</MuteNote>;
  }

  const { speech } = text.data;
  if (speech === null) return null;

  const together = togetherWords(speech);

  return (
    <div className="flex flex-col gap-1 text-ink">
      <FoldableText name="말" piece={speech.text} />
      {together && <MuteNote>{together}</MuteNote>}
    </div>
  );
};

const StageReasonPart = ({
  project,
  action,
}: Pick<ActionReasonProps, "project" | "action">) => {
  const retryPlace = useRetryPlace();
  const { data } = useSuspenseQuery(
    dayQueries.workStages(project, action.work),
  );
  const reason = reasonOfAction(data.starts, action);

  return (
    <div ref={retryPlace} tabIndex={-1} className="outline-none">
      {reason.state === "written" ? (
        <dl className="flex flex-col gap-2">
          <ReasonEntry name="이 단계에서 할 일" value={reason.todo} />
          <ReasonEntry name="이 단계의 이유" value={reason.why} />
        </dl>
      ) : (
        <MuteNote>{reason.words}</MuteNote>
      )}
    </div>
  );
};

const ReasonEntry = ({ name, value }: { name: string; value: string }) => (
  <div>
    <dt className="text-label text-ink-mute">{name}</dt>
    <dd className="text-body wrap-anywhere text-ink">{value}</dd>
  </div>
);

const MuteNote = ({ children }: { children: string }) => (
  <p className="text-label text-ink-mute">{children}</p>
);
