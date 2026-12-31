import type { ComponentProps, ComponentType } from "react";

import { Button } from "@/shared/ui/button";

interface RetryButtonProps {
  isRetrying: boolean;
  onRetry: () => void;
  as?: ComponentType<ComponentProps<"button">>;
  className?: string;
}

/** 받는 동안에도 초점을 잃지 않게 `disabled`를 쓰지 않는다. */
export const RetryButton = ({
  isRetrying,
  onRetry,
  as: Component = Button,
  className,
}: RetryButtonProps) => (
  <Component
    aria-disabled={isRetrying}
    onClick={isRetrying ? undefined : onRetry}
    className={className}
  >
    {isRetrying ? "받는 중" : "다시 시도"}
  </Component>
);
