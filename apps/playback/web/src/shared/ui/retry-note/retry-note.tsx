import { LinkButton } from "@/shared/ui/link-button";

interface RetryNoteProps {
  title: string;
  reason?: string;
  onRetry: () => void;
}

export const RetryNote = ({ title, reason, onRetry }: RetryNoteProps) => (
  <div className="flex flex-col items-start text-label">
    <p className="text-ink">{title}</p>
    {reason && <p className="wrap-anywhere">{reason}</p>}
    <LinkButton onClick={onRetry} className="-ml-1">
      다시 시도
    </LinkButton>
  </div>
);
