import { cn } from "@/shared/lib/cn";
import { trendBars } from "@/shared/lib/trend-bars";

const HEIGHT = 20;

type TrendDay = {
  /** 기록이 시작되기 전의 날은 `null`이다. */
  value: number | null;
  title: string;
};

interface TrendBarsProps {
  days: TrendDay[];
  label: string;
  /** 하루의 너비(px)다. */
  step: 4 | 2;
  className?: string;
}

export const TrendBars = ({ days, label, step, className }: TrendBarsProps) => {
  const bars = trendBars(
    days.map(({ value }) => value),
    { step, height: HEIGHT },
  );

  return (
    <svg
      role="img"
      aria-label={label}
      width={days.length * step}
      height={HEIGHT}
      className={cn("block shrink-0 fill-ink-mute", className)}
    >
      {bars.map(({ index, x, y, width, height }) => (
        <rect key={index} x={x} y={y} width={width} height={height}>
          <title>{days[index]?.title}</title>
        </rect>
      ))}
    </svg>
  );
};
