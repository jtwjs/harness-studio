import { LinkButton } from "@/shared/ui/link-button";
import { RetryButton } from "@/shared/ui/retry-button";

interface RetryNoteProps {
  title: string;
  reason?: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export const RetryNote = ({
  title,
  reason,
  isRetrying,
  onRetry,
}: RetryNoteProps) => (
  <div className="flex flex-col items-start text-label">
    <p className="text-ink">{title}</p>
    {reason && <p className="wrap-anywhere">{reason}</p>}
    <RetryButton
      as={LinkButton}
      isRetrying={isRetrying}
      onRetry={onRetry}
      className="-ml-1"
    />
  </div>
);
