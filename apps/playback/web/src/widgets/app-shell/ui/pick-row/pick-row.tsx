import { Check, CircleAlert, Minus, Plus, Undo2 } from "lucide-react";
import { type MouseEvent, type ReactNode, useState } from "react";

import { formatMonthDay } from "@/entities/day";
import { useChangeAdded } from "@/features/project-pick";
import type { ProjectPick } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { IconButton } from "@/shared/ui/icon-button";
import { Tooltip } from "@/shared/ui/tooltip";

import { failureReason, isListFileUnsaved } from "../../model/failure-reason";
import {
  type PickedRow,
  type PickLook,
  pickLook,
} from "../../model/project-picks";

const CELL = "h-12 border-b border-line py-1 align-middle font-normal";
const VALUE = "text-right text-label whitespace-nowrap text-ink-body";

const ACTIONS = {
  "not-added": {
    label: (name: string) => `${name} 추가`,
    tip: "메뉴에 추가",
    content: <Plus />,
    className: "border-line-control text-ink",
  },
  added: {
    label: (name: string) => `${name} 빼기`,
    tip: "메뉴에서 빼기",
    content: <Minus />,
    className: undefined,
  },
  removed: {
    label: (name: string) => `${name} 빼기 되돌리기`,
    tip: null,
    content: (
      <>
        <Undo2 />
        되돌리기
      </>
    ),
    className:
      "w-auto gap-1.5 border-line-control px-3 text-body font-medium whitespace-nowrap text-ink [&>svg]:size-3.5",
  },
};

interface PickRowProps extends PickedRow {
  /** 추가한 프로젝트를 적는 파일의 자리다. 아직 모르면 `undefined`다. */
  listFile: string | undefined;
  onPress: (project: ProjectPick, from: PickLook) => void;
  onSaved: (key: string) => void;
}

export const PickRow = ({
  project,
  press,
  listFile,
  onPress,
  onSaved,
}: PickRowProps) => {
  const [isTipOpen, setIsTipOpen] = useState(false);
  const { isSaving, error, change } = useChangeAdded();
  const { key, name, short, folder, sessions, lastDay } = project;
  const look = pickLook({ project, press });
  const action = ACTIONS[look];
  const isSaved = press?.isSaved ?? false;
  // 저장됐다는 표시가 `isSaving`이 풀리는 것보다 한 번 먼저 그려진다.
  const isLocked = isSaving && !isSaved;
  const failure = isLocked ? null : error;

  const changeProject = (event: MouseEvent) => {
    if (isLocked) return;

    const isRemoving = look === "added";
    // radix-ui는 눌러도 풍선을 닫는다. 추가한 뒤에는 빼는 단추의 풍선으로 바뀌어 남는다.
    if (!isRemoving) event.preventDefault();
    onPress(project, look);
    change(
      isRemoving ? { add: [], remove: [key] } : { add: [key], remove: [] },
      { onSaved: () => onSaved(key) },
    );
  };

  return (
    <tr>
      <th scope="row" className={cn(CELL, "text-left")}>
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border font-mono text-value-small font-medium",
              look === "added"
                ? "border-rail bg-rail text-rail-ink"
                : "border-line-strong bg-surface-raised text-ink-body",
            )}
          >
            {short}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-heading text-ink">{name}</div>
            <div className={cn("flex gap-x-2", failure && "flex-wrap")}>
              <span className="min-w-0 truncate font-mono text-value-small text-ink-mute">
                {folder}
              </span>
              <span
                role="status"
                className="flex shrink-0 items-center gap-1 text-label font-medium empty:absolute"
              >
                {isLocked && "저장하는 중"}
                {isSaved && <SavedNote isAdded={look === "added"} />}
              </span>
              {failure && (
                <Failure
                  reason={
                    isListFileUnsaved(failure) && listFile !== undefined ? (
                      <>
                        이 파일에 쓸 수 없어요:{" "}
                        <span className="font-mono">{listFile}</span>
                      </>
                    ) : (
                      failureReason(failure)
                    )
                  }
                />
              )}
            </div>
          </div>
        </div>
      </th>
      {look !== "removed" && (
        <td className={cn(CELL, VALUE, "font-mono")}>
          {formatCount(sessions)}
        </td>
      )}
      {look !== "removed" && (
        <td className={cn(CELL, VALUE, lastDay !== null && "font-mono")}>
          {lastDay === null ? "기록 없음" : formatMonthDay(lastDay)}
        </td>
      )}
      <td
        colSpan={look === "removed" ? 3 : undefined}
        className={cn(CELL, "text-right")}
      >
        <Tooltip
          side="top"
          content={<span className="text-ink">{action.tip}</span>}
          open={isTipOpen && action.tip !== null}
          onOpenChange={(isOpen) => setIsTipOpen(isOpen && action.tip !== null)}
        >
          <IconButton
            label={action.label(name)}
            aria-disabled={isLocked}
            className={cn(
              action.className,
              isLocked && "bg-line enabled:hover:bg-line",
            )}
            onClick={changeProject}
          >
            {action.content}
          </IconButton>
        </Tooltip>
      </td>
    </tr>
  );
};

const SavedNote = ({ isAdded }: { isAdded: boolean }) => (
  <>
    <Check aria-hidden className="size-3 text-ink" />
    <span className="text-ink">
      {isAdded ? "메뉴에 추가했어요." : "뺐어요. 기록은 그대로 있어요."}
    </span>
  </>
);

/** 첫 글은 폴더의 옆에, 까닭은 그 아랫줄에 놓인다. */
const Failure = ({ reason }: { reason: ReactNode }) => (
  <div role="alert" className="contents text-label">
    <span className="flex items-center gap-1 font-medium text-ink">
      <CircleAlert aria-hidden className="size-3 text-state-blocked" />
      저장하지 못했어요.
    </span>
    <span className="basis-full wrap-anywhere text-ink-body">{reason}</span>
  </div>
);
