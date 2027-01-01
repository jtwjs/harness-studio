import type { DayAction } from "@/shared/api";

import { stageEvidence } from "../../model/stage-evidence";
import { useWorkStages } from "../../model/use-work-stages";

interface StageEvidenceProps {
  project: string;
  action: DayAction;
}

/** 단계의 답을 못 받은 까닭과 다시 시도는 「왜」에 있다. */
export const StageEvidence = ({ project, action }: StageEvidenceProps) => {
  const received = useWorkStages({ project, workKey: action.work });
  if (received.state === "waiting") {
    return <div aria-hidden className="h-8" />;
  }
  if (received.state !== "received") return null;

  return stageEvidence(received.stages.starts, action).map((line) => (
    <p key={line} className="text-label">
      {line}
    </p>
  ));
};
