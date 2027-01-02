import { CircleAlert } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { RetryButton } from "@/shared/ui/retry-button";
import { useShellWindows } from "@/widgets/app-shell";

import { failureWords } from "../../model/failure-words";

interface DashboardFailureProps {
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}

export const DashboardFailure = ({
  error,
  isRetrying,
  onRetry,
}: DashboardFailureProps) => {
  const { openFolders } = useShellWindows();
  const { title, reason, isFolderUnread } = failureWords(error);

  return (
    <div
      role="alert"
      className="flex h-90 flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-center"
    >
      <CircleAlert aria-hidden className="size-3.5 text-state-blocked" />
      <h2 className="text-heading text-ink">{title}</h2>
      <p className="text-label wrap-anywhere text-ink-body">{reason}</p>
      <div className="flex gap-2 pt-2">
        {isFolderUnread && <Button onClick={openFolders}>기록 폴더</Button>}
        <RetryButton isRetrying={isRetrying} onRetry={onRetry} />
      </div>
    </div>
  );
};
