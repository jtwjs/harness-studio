import type { Device } from "../../config/day-words.ts";

const DEVICE_FILLS: Record<Device, string> = {
  hook: "fill-device-hook",
  rule: "fill-device-rule",
};

interface DeviceMarkProps {
  device: Device;
}

export const DeviceMark = ({ device }: DeviceMarkProps) => (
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
);
