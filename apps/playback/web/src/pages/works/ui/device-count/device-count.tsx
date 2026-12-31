import { DEVICE_WORDS } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { type Device, NO_RECORD } from "../../config/devices";
import { DeviceMark } from "../device-mark";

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
    <DeviceMark device={device} />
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
