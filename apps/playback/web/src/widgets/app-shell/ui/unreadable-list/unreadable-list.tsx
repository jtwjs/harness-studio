import type { ComponentProps } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";
import { Button } from "@/shared/ui/button";
import { RetryButton } from "@/shared/ui/retry-button";

import { BodyGuide } from "../body-guide";

const TEXT =
  "파일 형식이 잘못됐거나 읽을 권한이 없어요. 파일을 고친 뒤 「다시 시도」를 눌러 주세요. 고칠 수 없으면 파일을 지워 주세요. 그러면 프로젝트를 처음부터 다시 추가할 수 있어요.";

type UnreadableListProps = Pick<
  ComponentProps<typeof RetryButton>,
  "isRetrying" | "onRetry"
>;

/** 추가한 프로젝트의 목록 파일을 못 읽었을 때의 본문이다. */
export const UnreadableList = ({
  isRetrying,
  onRetry,
}: UnreadableListProps) => {
  const refreshStatus = useRefreshStatus();
  useChangeEvents({
    project: null,
    queryKey: dayQueries.projects().queryKey,
    onListChanged: () => {
      refreshStatus();
      onRetry();
    },
  });

  return (
    <BodyGuide look="plain" title="목록 파일을 고쳐야 볼 수 있어요" text={TEXT}>
      <div>
        <RetryButton
          as={PrimaryButton}
          isRetrying={isRetrying}
          onRetry={onRetry}
        />
      </div>
    </BodyGuide>
  );
};

const PrimaryButton = (props: ComponentProps<"button">) => (
  <Button variant="primary" {...props} />
);
