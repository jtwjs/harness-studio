import { cva } from "class-variance-authority";
import { useId } from "react";

import {
  type Device,
  DEVICE_WORDS,
  DeviceMark,
  NO_COUNT_WORDS,
} from "@/entities/day";
import type { Count } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { Skeleton } from "@/shared/ui/skeleton";

const DEVICES: Device[] = ["hook", "rule"];

const LEFT_OUT_NOUNS: Record<Device, string> = {
  hook: "막음",
  rule: "위반",
};

type KindCount = {
  total: Count;
  /** 프로젝트를 몰라 `total`에서 뺀 수다. */
  leftOut: number;
};

interface KindLineProps {
  picked: Device;
  /** 받는 중이면 `null`이다. */
  counts: Record<Device, KindCount> | null;
  /** 그래프의 왼쪽에 설 때의 폭(px)이다. 그래프 위에 쌓으면 없다. */
  width?: number;
  onPick: (device: Device) => void;
}

export const KindLine = ({ picked, counts, width, onPick }: KindLineProps) => {
  const name = useId();

  return (
    <div
      role="radiogroup"
      aria-label="종류"
      className={cn(
        "flex shrink-0",
        width === undefined
          ? "flex-wrap items-center gap-x-4"
          : "flex-col items-start pr-6",
      )}
      style={{ width }}
    >
      {DEVICES.map((device) => (
        <KindOption
          key={device}
          name={name}
          device={device}
          isPicked={device === picked}
          count={counts && counts[device]}
          onPick={onPick}
        />
      ))}
      <p className="text-label break-keep text-ink-mute">
        게이트 막음은 아직 이 화면에서 볼 수 없다
      </p>
    </div>
  );
};

const optionStyle = cva(
  "relative flex h-7 w-fit items-center gap-2 text-body whitespace-nowrap",
  {
    variants: {
      isPicked: {
        true: "font-semibold text-ink",
        false: "text-ink-body hover:text-ink",
      },
    },
  },
);

const radioRingStyle = cva("fill-none", {
  variants: { isPicked: { true: "stroke-ink", false: "stroke-line-control" } },
});

const countStyle = cva("font-mono text-value", {
  variants: {
    isPicked: { true: "font-semibold", false: "font-normal text-ink-mute" },
  },
});

interface KindOptionProps {
  /** 한 묶음의 라디오가 같이 쓰는 이름이다. */
  name: string;
  device: Device;
  isPicked: boolean;
  count: KindCount | null;
  onPick: (device: Device) => void;
}

const KindOption = ({
  name,
  device,
  isPicked,
  count,
  onPick,
}: KindOptionProps) => (
  <div>
    <label className={cn(optionStyle({ isPicked }))}>
      <input
        type="radio"
        name={name}
        value={device}
        checked={isPicked}
        className="absolute inset-0 cursor-pointer appearance-none rounded-sm"
        onChange={() => onPick(device)}
      />
      <RadioMark isPicked={isPicked} />
      <DeviceMark device={device} />
      <span>{DEVICE_WORDS[device]}</span>
      {count ? (
        <CountWords count={count.total} isPicked={isPicked} />
      ) : (
        <Skeleton width={28} />
      )}
    </label>
    {count !== null && count.leftOut > 0 && (
      <p className="pl-5.5 text-label break-keep text-ink-mute">
        {`프로젝트를 모르는 ${LEFT_OUT_NOUNS[device]} ${formatCount(count.leftOut)}번은 빠져 있다`}
      </p>
    )}
  </div>
);

const RadioMark = ({ isPicked }: Pick<KindOptionProps, "isPicked">) => (
  <svg aria-hidden width={14} height={14} className="shrink-0">
    <circle
      cx={7}
      cy={7}
      r={5.5}
      strokeWidth={1.5}
      className={cn(radioRingStyle({ isPicked }))}
    />
    {isPicked && <circle cx={7} cy={7} r={3} className="fill-ink" />}
  </svg>
);

interface CountWordsProps extends Pick<KindOptionProps, "isPicked"> {
  count: Count;
}

const CountWords = ({ count, isPicked }: CountWordsProps) =>
  "value" in count ? (
    <span className={cn(countStyle({ isPicked }))}>
      {formatCount(count.value)}
    </span>
  ) : (
    <span className="text-label font-normal text-ink-mute">
      {NO_COUNT_WORDS[count.none]}
    </span>
  );
