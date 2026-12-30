import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { failureReason, isServerSilent } from "../../model/failure-reason";

interface LoadFailureProps {
  /** 서버가 답은 했을 때의 제목이다. */
  title: string;
  error: Error;
  onRetry: () => void;
}

export const LoadFailure = ({ title, error, onRetry }: LoadFailureProps) => (
  <Message
    place="page"
    title={isServerSilent(error) ? "서버에 닿지 못했다" : title}
    lines={[failureReason(error)]}
    action={<Button onClick={onRetry}>다시 시도</Button>}
  />
);
