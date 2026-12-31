import { Minus, Plus, Scan } from "lucide-react";
import { Slider } from "radix-ui";

import { formatLength } from "@/entities/day";
import { IconButton } from "@/shared/ui/icon-button";
import { Tooltip } from "@/shared/ui/tooltip";

import type { BoardFrame } from "../../model/board-frame";
import type { TimelineView } from "../../lib/view-window";

const BARE_BUTTON = "size-6 border-transparent disabled:border-transparent";

interface ZoomControlProps {
  frame: BoardFrame;
  hasFoldInView: boolean;
  onViewChange: (view: TimelineView) => void;
}

export const ZoomControl = ({
  frame: { viewport, view },
  hasFoldInView,
  onViewChange,
}: ZoomControlProps) => {
  const level = viewport.levelOf(view);
  const length = level === 0 ? "하루" : formatLength(viewport.lengthMs(view));

  return (
    <div
      role="group"
      aria-label="확대"
      className="flex shrink-0 items-center gap-1"
    >
      <IconButton
        label="넓게 보기"
        disabled={level === 0}
        onClick={() => onViewChange(viewport.zoomOut(view))}
        className={BARE_BUTTON}
      >
        <Minus />
      </IconButton>
      <Slider.Root
        value={[level]}
        max={Math.max(1, viewport.lastLevel)}
        disabled={viewport.lastLevel === 0}
        onValueChange={([next = level]) =>
          onViewChange(viewport.atLevel(view, next))
        }
        className="group relative flex h-6 w-19 cursor-pointer touch-none items-center @one-row:hidden @named-counts:flex"
      >
        <Slider.Track className="h-0.5 w-full bg-line-control" />
        <Slider.Thumb
          aria-label="보이는 길이"
          aria-valuetext={length}
          className="block size-3 rounded-full border-[1.5px] border-ink bg-surface transition-transform group-hover:scale-117 group-active:scale-117 group-active:bg-ink"
        />
      </Slider.Root>
      <IconButton
        label="좁게 보기"
        disabled={level === viewport.lastLevel}
        onClick={() => onViewChange(viewport.zoomIn(view))}
        className={BARE_BUTTON}
      >
        <Plus />
      </IconButton>
      <div className="w-17 text-center text-label whitespace-nowrap">
        <p className="font-semibold text-ink">{length}</p>
        {hasFoldInView && level !== 0 && (
          <p className="text-ink-mute">접은 틈 빼고</p>
        )}
      </div>
      <Tooltip side="bottom" content="한 화면에 맞춤">
        <IconButton
          label="한 화면에 맞춤"
          onClick={() => onViewChange(viewport.fitDay())}
          className={BARE_BUTTON}
        >
          <Scan />
        </IconButton>
      </Tooltip>
    </div>
  );
};
