import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import type { MapScene } from "../../model/map-scene";

const FIRST_LANE_Y = 18;
const LANE_Y = 5;

interface MapPictureProps {
  scene: MapScene;
  hasStageRecord: boolean;
}

export const MapPicture = ({ scene, hasStageRecord }: MapPictureProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    {scene.folds.map(({ x, widthX }) => (
      <span
        key={x}
        className="absolute top-3.25 h-9.75 bg-line"
        style={{ left: x, width: widthX }}
      />
    ))}
    {scene.lanes.map(({ lane, bars }, index) => {
      const tone = hasStageRecord ? STAGE_TONES[lane] : UNRECORDED_TONE;

      return bars.map(({ x, widthX, isDim }) => (
        <span
          key={`${lane} ${x}`}
          data-dim={isDim || undefined}
          className={cn("absolute h-1", tone.narrow, tone.dimRun)}
          style={{ left: x, top: FIRST_LANE_Y + index * LANE_Y, width: widthX }}
        />
      ));
    })}
    {scene.blocks.map(({ x, widthX, isDim }) => (
      <span
        key={x}
        data-dim={isDim || undefined}
        className="absolute bottom-0 h-1.5 bg-device-hook dim:bg-device-hook-dim"
        style={{ left: x, width: widthX }}
      />
    ))}
    {scene.ticks.map(({ atMs, x }) => (
      <span
        key={atMs}
        className="absolute -top-px pl-0.5 font-mono text-value-small text-ink-mute"
        style={{ left: x }}
      >
        {formatClock(atMs)}
      </span>
    ))}
  </div>
);
