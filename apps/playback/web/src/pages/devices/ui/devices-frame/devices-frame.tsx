import type { ReactNode } from "react";

import { useRetryPlace } from "@/shared/model/retry-focus";

import { KindLine } from "../kind-line";

interface DevicesFrameProps {
  /** 받는 중이면 뼈대가 본문을 대신한다. */
  isLoading?: boolean;
  children?: ReactNode;
}

export const DevicesFrame = ({
  isLoading = false,
  children,
}: DevicesFrameProps) => {
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="장치의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {isLoading ? <KindLine blocks={null} /> : children}
    </section>
  );
};
