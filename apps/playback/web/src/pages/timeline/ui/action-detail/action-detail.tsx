import { X } from "lucide-react";

import { toolKindOf, toolWordOf } from "@/entities/day";
import type { DayAction, DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { IconButton } from "@/shared/ui/icon-button";

import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import { TOOL_ICONS } from "../../config/tool-icons";
import { factsOf, stageFact } from "../../model/action-facts";
import { laneOf } from "../../model/stage-lanes";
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
  const Icon = TOOL_ICONS[toolKindOf(action.tool)];
  const lane = laneOf(action, day.hasStageRecord);
  const tone = day.hasStageRecord ? STAGE_TONES[lane] : UNRECORDED_TONE;
  const stage = stageFact(action);

  return (
    <div className="flex shrink-0 flex-col gap-4 p-4">
      <div className="sticky top-0 z-1 -mx-4 -mt-4 flex h-13 items-center gap-2 bg-surface px-4">
        <span
          className={cn(
            "flex size-5.5 shrink-0 items-center justify-center rounded-sm",
            tone.run,
            tone.onRun,
          )}
        >
          <Icon aria-hidden className="size-3.5 stroke-[1.75]" />
        </span>
        <h2 className="min-w-0 truncate text-title text-ink">
          {toolWordOf(action.tool)}
        </h2>
        <IconButton
          label="닫기"
          onClick={onClose}
          className="ml-auto border-transparent"
        >
          <X />
        </IconButton>
      </div>
      {action.targetName !== null && (
        <p className="-mt-4 font-mono text-value-small wrap-anywhere">
          {action.targetName}
        </p>
      )}
      <dl className="border-t border-line pt-2">
        {factsOf(day, action).map(({ name, value, note }) => (
          <div key={name} className="flex min-h-6 items-center text-label">
            <dt className="w-26 shrink-0 text-ink-mute">{name}</dt>
            <dd className="flex min-w-0 gap-2 text-ink">
              <span className="font-semibold wrap-anywhere">{value}</span>
              {note && <span className="shrink-0">{note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {action.blocks.length > 0 ? (
        <BlockChain day={day} blockedAction={action} onSelect={onSelect} />
      ) : (
        <ActionWork key={action.call} call={action.call} />
      )}
      <section className="border-t border-line pt-2">
        <div className="flex h-7 items-center gap-2">
          <h3 className="text-heading text-ink">단계</h3>
          <span
            aria-hidden
            className={cn("ml-auto size-2.5 rounded-xs border", tone.dot)}
          />
          <span className="text-heading text-ink">{stage.word}</span>
          {stage.isGuess && (
            <span className="text-label text-ink-mute">추정</span>
          )}
        </div>
        {stage.source && <p className="text-label">{stage.source}</p>}
        {stage.isGuess && (
          <StageEvidence project={day.project} action={action} />
        )}
      </section>
    </div>
  );
};
