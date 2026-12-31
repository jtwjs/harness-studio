import { type ReactNode, type SyntheticEvent, useState } from "react";
import { flushSync } from "react-dom";

import { AttachedTooltip } from "@/shared/ui/attached-tooltip";

import { blockId } from "../../lib/block-id";
import type { BoardBlock } from "../../model/board-blocks";

interface BlockTooltipsProps {
  blocks: BoardBlock[];
  /** `blocks`를 그린 네모다. 풍선이 뜨고 닫혀도 다시 그리지 않는다. */
  children: ReactNode;
}

/** 네모가 수천 개라 풍선은 올리거나 초점을 둔 네모에만 단다. */
export const BlockTooltips = ({ blocks, children }: BlockTooltipsProps) => {
  /** 마지막에 닿은 둘이다. 앞의 것은 풍선이 스스로 닫힐 때까지 둔다. */
  const [touched, setTouched] = useState<HTMLElement[]>([]);
  const shown = touched.flatMap((element) => {
    const block = blocks.find(({ call }) => blockId(call) === element.id);

    return block ? [{ element, block }] : [];
  });
  if (shown.length < touched.length) {
    setTouched(shown.map(({ element }) => element));
  }

  const touch = ({ target }: SyntheticEvent) => {
    const element = target instanceof Element ? target.closest("button") : null;
    if (!element || touched.at(-1) === element) return;

    const [last] = touched.filter((own) => own !== element).slice(-1);
    // 바로 뒤에 오는 pointermove와 focusin을 풍선이 받게 한다.
    flushSync(() => setTouched(last ? [last, element] : [element]));
  };

  return (
    <>
      <div
        className="contents"
        onPointerOverCapture={touch}
        onFocusCapture={touch}
      >
        {children}
      </div>
      {shown.map(({ element, block }) => (
        <AttachedTooltip
          key={element.id}
          side="top"
          element={element}
          content={<BlockWords block={block} />}
        />
      ))}
    </>
  );
};

const BlockWords = ({
  block: {
    dimWork,
    words: { title, clock, run },
  },
}: {
  block: BoardBlock;
}) => (
  <>
    {dimWork !== null && <p>{dimWork}</p>}
    <p className="max-w-80 font-semibold wrap-anywhere text-ink">{title}</p>
    <p>{`${clock} · ${run}`}</p>
  </>
);
