import { useIsFetching, useQuery } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import { useChangeAdded } from "@/features/project-pick";
import type { ProjectPick } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";

import { useShellWindows } from "../../model/shell-windows";
import { SaveFailureReason } from "../save-failure-reason";

interface AddOrChooseProps {
  /** 바로 추가할 것이 없으면 `null`이다. */
  added: { label: string; projects: ProjectPick[] } | null;
  chooseLabel: string;
}

/** 본문에서 바로 추가하거나 고르는 창을 연다. */
export const AddOrChoose = ({ added, chooseLabel }: AddOrChooseProps) => {
  const { openPicker } = useShellWindows();
  const { isSaving, isSaved, error, change } = useChangeAdded();
  // 상태는 껍데기가 받고, 여기서는 받은 것을 읽기만 한다.
  const status = useQuery({ ...ruleQueries.status(), enabled: false });
  const isListFetching =
    useIsFetching({ queryKey: dayQueries.projects().queryKey, exact: true }) >
    0;
  // 이 본문은 목록이 와야 바뀐다. 그 전에 풀면 저장한 것을 또 누르게 된다.
  const isLocked = isSaving || (isSaved && isListFetching);
  const lockedLook = isLocked && "bg-line aria-disabled:bg-line";

  const add = (projects: ProjectPick[]) =>
    change({ add: projects.map(({ key }) => key), remove: [] });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {added && (
          <Button
            variant="primary"
            aria-disabled={isLocked}
            onClick={isLocked ? undefined : () => add(added.projects)}
            className={cn("max-w-full", lockedLook)}
          >
            <span className="truncate">
              {isLocked ? "저장하는 중" : added.label}
            </span>
          </Button>
        )}
        <Button
          variant={added ? "secondary" : "primary"}
          aria-disabled={isLocked}
          onClick={isLocked ? undefined : openPicker}
          className={cn(lockedLook)}
        >
          {chooseLabel}
        </Button>
      </div>
      {error && (
        <div role="alert" className="flex gap-1 text-label text-ink">
          <CircleAlert
            aria-hidden
            className="mt-0.5 size-3 shrink-0 text-state-blocked"
          />
          <span className="min-w-0 wrap-anywhere">
            <span className="font-medium">저장하지 못했어요.</span>{" "}
            <SaveFailureReason
              error={error}
              listFile={status.data?.projectListFile}
            />
          </span>
        </div>
      )}
    </div>
  );
};
