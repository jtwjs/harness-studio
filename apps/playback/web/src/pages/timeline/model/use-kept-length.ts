import { useEffect, useEffectEvent, useState } from "react";

/** 창의 크기를 끄는 동안 주소를 거듭 갈지 않는다. */
const RESIZE_REST_MS = 150;

/** 주소에는 밀리초로 반올림해 담는다. 그 오차를 새 길이로 보면 폭이 바뀔 때마다 쌓인다. */
const isSameLength = (one: number, other: number) => Math.abs(one - other) <= 1;

interface KeptLengthOptions {
  /** 주소에 담긴 길이다. */
  span: number | undefined;
  /** 바닥의 폭이다. 재기 전이면 `null`이다. */
  width: number | null;
  /** 폭이 바뀌어 보이는 길이가 주소와 달라졌다. */
  onLengthChange: () => void;
}

/** 바닥의 폭이 바뀌어도 1분의 폭이 같은 길이를 준다. */
export const useKeptLength = ({
  span,
  width,
  onLengthChange,
}: KeptLengthOptions): number | undefined => {
  const [seen, setSeen] = useState<{ span: number; msPerX: number } | null>(
    null,
  );
  const isNewSpan = width !== null && span !== undefined && seen?.span !== span;
  if (isNewSpan) {
    setSeen({
      span,
      msPerX:
        seen !== null && isSameLength(span, seen.msPerX * width)
          ? seen.msPerX
          : span / width,
    });
  }

  const lengthMs =
    span === undefined || width === null || seen === null || isNewSpan
      ? span
      : Math.round(seen.msPerX * width);

  const notify = useEffectEvent(onLengthChange);

  useEffect(() => {
    if (lengthMs === span) return;

    const timer = setTimeout(() => notify(), RESIZE_REST_MS);

    return () => clearTimeout(timer);
  }, [lengthMs, span]);

  return lengthMs;
};
