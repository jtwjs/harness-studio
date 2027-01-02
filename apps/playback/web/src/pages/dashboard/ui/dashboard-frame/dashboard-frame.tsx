import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { useRetryPlace } from "@/shared/model/retry-focus";

import { CARD_GRID } from "../../config/card-grid";

const CARD = "rounded-xl border border-line bg-surface";
const BONE = "rounded-xs bg-line";
const TOTALS = ["worked", "judged", "verdicts"];
const PROJECTS = ["first", "second", "third", "fourth"];

interface DashboardFrameProps {
  /** 처음 받는 중이다. 뼈대가 본문을 대신한다. */
  isLoading?: boolean;
  children?: ReactNode;
}

export const DashboardFrame = ({
  isLoading = false,
  children,
}: DashboardFrameProps) => {
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="요약"
      aria-busy={isLoading}
      className="flex flex-col gap-4 pb-4 outline-none"
    >
      {isLoading ? <DashboardSkeleton /> : children}
    </section>
  );
};

const DashboardSkeleton = () => (
  <>
    <div className={cn(CARD, "grid grid-cols-3 divide-x divide-line")}>
      {TOTALS.map((total) => (
        <div key={total} className="flex flex-col gap-2.5 px-4 py-3">
          <span className={cn(BONE, "h-3 w-1/2")} />
          <span className={cn(BONE, "h-6 w-7/10")} />
          <span className={cn(BONE, "h-3 w-2/5")} />
        </div>
      ))}
    </div>
    <div className={cn(CARD, "flex h-53 flex-col gap-3 px-4 py-3")}>
      <span className={cn(BONE, "h-4 w-3/10")} />
      <span className={cn(BONE, "h-37")} />
    </div>
    <div className={CARD_GRID}>
      {PROJECTS.map((project) => (
        <div
          key={project}
          className={cn(CARD, "flex h-74.5 flex-col justify-between px-4 py-3")}
        >
          <span className={cn(BONE, "h-4 w-2/5")} />
          <span className={cn(BONE, "h-3 w-3/5")} />
          <span className={cn(BONE, "h-3 w-7/10")} />
          <span className={cn(BONE, "h-3")} />
          <span className={cn(BONE, "h-17.5")} />
          <span className={cn(BONE, "h-3 w-9/10")} />
          <span className={cn(BONE, "h-3")} />
        </div>
      ))}
    </div>
  </>
);
