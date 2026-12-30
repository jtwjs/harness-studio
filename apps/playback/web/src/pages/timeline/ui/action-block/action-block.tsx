import { STAGE_WORDS } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import type { StageTone } from "../../config/stage-tones";
import { TOOL_ICONS } from "../../config/tool-icons";
import { blockId } from "../../lib/block-id";
import { BLOCK_Y, ROW_Y } from "../../lib/lane-stack";
import type { BoardBlock } from "../../model/board-blocks";

const ROW_INSET_Y = (ROW_Y - BLOCK_Y) / 2;

interface ActionBlockProps {
  block: BoardBlock;
  tone: StageTone;
  onSelect: (call: string) => void;
}

export const ActionBlock = ({ block, tone, onSelect }: ActionBlockProps) => {
  const { call, lane, words, dimWork, hit, isSelected } = block;
  const { title, clock, run, blocks } = words;

  return (
    <Tooltip
      side="top"
      content={
        <>
          {dimWork !== null && <p>{dimWork}</p>}
          <p className="max-w-80 font-semibold wrap-anywhere text-ink">
            {title}
          </p>
          <p>{`${clock} · ${run}`}</p>
        </>
      }
    >
      <button
        type="button"
        id={blockId(call)}
        aria-label={[
          ...(dimWork === null ? [] : [dimWork]),
          title,
          clock,
          run,
          STAGE_WORDS[lane],
          ...blocks,
        ].join(", ")}
        aria-current={isSelected || undefined}
        tabIndex={-1}
        onClick={() => onSelect(call)}
        className="group absolute cursor-pointer"
        style={{
          left: hit.x,
          top: block.topY - ROW_INSET_Y,
          width: hit.widthX,
          height: ROW_Y,
        }}
      >
        <BlockFace block={block} tone={tone} />
      </button>
    </Tooltip>
  );
};

const BlockFace = ({ block, tone }: { block: BoardBlock; tone: StageTone }) => {
  const { x, widthX, runX, hit, isNarrow, isSelected, isCurrent } = block;
  const isDim = block.dimWork !== null;
  const runColor = isDim ? tone.dimRun : tone.run;
  const softColor = isDim ? tone.dimSoft : tone.soft;
  const narrowColor = isDim ? tone.dimRun : tone.narrow;

  return (
    <span
      className={cn(
        "absolute overflow-hidden rounded-sm",
        isNarrow ? narrowColor : softColor,
        isSelected
          ? "outline-2 outline-offset-2 outline-accent-ink"
          : "group-hover:outline-1 group-hover:outline-offset-1 group-hover:outline-ink",
        isCurrent &&
          "in-data-keyed:outline-2 in-data-keyed:outline-offset-2 in-data-keyed:outline-accent-ink",
      )}
      style={{
        left: x - hit.x,
        top: ROW_INSET_Y,
        width: widthX,
        height: BLOCK_Y,
      }}
    >
      {!isNarrow && (
        <>
          <span
            className={cn("absolute inset-y-0 left-0", runColor)}
            style={{ width: runX }}
          />
          {!isDim && (
            <span
              className={cn("absolute inset-0 rounded-sm border", tone.edge)}
            />
          )}
          <BlockText block={block} onRun={tone.onRun} />
        </>
      )}
    </span>
  );
};

const BlockText = ({ block, onRun }: { block: BoardBlock; onRun: string }) => {
  const { label, labelText, runX, widthX, tool, dimWork } = block;
  if (!label) return null;

  const Icon = TOOL_ICONS[tool];
  const isOnRun = label.zone === "run";
  const dimColor = isOnRun ? "text-ink-body" : "text-ink-mute";
  const color = isOnRun ? onRun : "text-ink";

  return (
    <span
      className={cn(
        "absolute inset-y-0 flex items-center gap-1 text-label font-medium whitespace-nowrap",
        label.text ? "px-1.25" : "justify-center",
        dimWork === null ? color : dimColor,
      )}
      style={
        isOnRun
          ? { left: 0, width: runX }
          : { left: runX, width: widthX - runX }
      }
    >
      <Icon className="size-3 shrink-0 stroke-[1.75]" />
      {label.text && labelText}
    </span>
  );
};
