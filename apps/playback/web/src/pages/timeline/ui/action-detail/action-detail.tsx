import { X } from "lucide-react";

import { toolKindOf } from "@/entities/day";
import type { DayAction, DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { IconButton } from "@/shared/ui/icon-button";
import { Skeleton } from "@/shared/ui/skeleton";

import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import { TOOL_ICONS } from "../../config/tool-icons";
import { headFacts, hasKnownStage, placeFacts } from "../../model/action-facts";
import { detailTitle } from "../../model/action-title";
import { laneOf } from "../../model/stage-lanes";
import { useActionText } from "../../model/use-action-text";
import { ActionChecks } from "../action-checks";
import { ActionReason } from "../action-reason";
import { ActionWork } from "../action-work";
import { BlockChain } from "../block-chain";
import { StageEvidence } from "../stage-evidence";

interface ActionDetailProps {
  day: DayResponse;
  action: DayAction;
  onSelect: (action: DayAction) => void;
  onClose: () => void;
}

export const ActionDetail = ({
  day,
  action,
  onSelect,
  onClose,
}: ActionDetailProps) => {
  const text = useActionText(action);
  const title = detailTitle(action, text);
  const Icon = TOOL_ICONS[toolKindOf(action.tool)];
  const lane = laneOf(action, day.hasStageRecord);
  const tone = day.hasStageRecord ? STAGE_TONES[lane] : UNRECORDED_TONE;
  const { kind, clock, run, stage } = headFacts(day, action);
  const isStageKnown = hasKnownStage(action);

  return (
    <div className="flex shrink-0 flex-col gap-4 p-4">
      <div className="sticky top-0 z-1 -mx-4 -mt-4 flex justify-end bg-surface px-4 pt-3 pb-2">
        <IconButton
          label="닫기"
          onClick={onClose}
          className="border-transparent"
        >
          <X />
        </IconButton>
      </div>
      {/* 닫기 단추의 띠보다 위에 그려야, 긴 제목이 띠에 가리지 않고 굴러 나간다. */}
      <div className="z-2 -mt-12 mr-9 flex items-start gap-2">
        <span
          className={cn(
            "flex size-5.5 shrink-0 items-center justify-center rounded-sm",
            tone.run,
            tone.onRun,
          )}
        >
          <Icon aria-hidden className="size-3.5 stroke-[1.75]" />
        </span>
        {title === null ? (
          <span className="flex h-lh items-center text-title">
            <Skeleton width={180} />
          </span>
        ) : (
          <h2 className="min-w-0 text-title wrap-anywhere text-ink">{title}</h2>
        )}
      </div>
      <p className="-mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
        <span>{kind}</span>
        <span className="font-mono text-value-small font-semibold text-ink">
          {clock}
        </span>
        <span className="flex gap-1">
          {run.name}
          <span className="font-semibold text-ink">{run.value}</span>
          {run.note && <span>{run.note}</span>}
        </span>
        <span className="flex items-center gap-1 font-semibold text-ink">
          {isStageKnown && (
            <span
              aria-hidden
              className={cn("size-2.5 rounded-xs border", tone.dot)}
            />
          )}
          {stage}
        </span>
      </p>
      <ActionReason project={day.project} action={action} text={text} />
      {action.blocks.length > 0 && (
        <BlockChain day={day} blockedAction={action} onSelect={onSelect} />
      )}
      <ActionChecks day={day} action={action} />
      <div className="border-t border-line pt-2">
        <dl>
          {placeFacts(day, action).map(({ name, value, note }) => (
            <div key={name} className="flex min-h-6 items-center text-label">
              <dt className="w-26 shrink-0 text-ink-mute">{name}</dt>
              <dd className="flex min-w-0 gap-2 text-ink">
                <span className="font-semibold wrap-anywhere">{value}</span>
                {note && <span className="shrink-0">{note}</span>}
              </dd>
            </div>
          ))}
        </dl>
        {isStageKnown && (
          <StageEvidence project={day.project} action={action} />
        )}
      </div>
      <ActionWork key={action.call} action={action} />
    </div>
  );
};
