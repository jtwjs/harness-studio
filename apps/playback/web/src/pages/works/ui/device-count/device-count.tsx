import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { type Device, DEVICE_WORDS, NO_RECORD } from "../../config/devices";

const DEVICE_FILLS: Record<Device, string> = {
  hook: "fill-device-hook",
  rule: "fill-device-rule",
};

interface DeviceCountProps {
  device: Device;
  /** 기록이 없으면 `null`이다. */
  count: number | null;
  className?: string;
}

export const DeviceCount = ({ device, count, className }: DeviceCountProps) => (
  <div
    className={cn(
      "flex h-6 items-center gap-2 text-label whitespace-nowrap",
      className,
    )}
  >
    <svg
      aria-hidden
      width={10}
      height={12}
      shapeRendering="crispEdges"
      className="shrink-0"
    >
      <rect x={1} y={1} width={8} height={8} className={DEVICE_FILLS[device]} />
      <path d="M0 10.5H10" className="stroke-ink" />
    </svg>
    <span className="text-ink-body">{DEVICE_WORDS[device]}</span>
    {count === null ? (
      <NoValue>{NO_RECORD}</NoValue>
    ) : (
      <span
        className={cn(
          "font-mono text-value-small",
          count === 0 ? "text-ink-mute" : "font-semibold text-ink",
        )}
      >
        {formatCount(count)}
      </span>
    )}
  </div>
);
