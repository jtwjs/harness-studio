import { ChevronRight } from "lucide-react";
import type { ReactNode, Ref } from "react";

import type { Scene } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import { AFTER_WORDS, NEXT_WORDS } from "../../config/status-words";

interface SceneItemProps {
  scene: Pick<
    Scene,
    "targetName" | "pattern" | "next" | "nextPattern" | "after"
  >;
  time: string;
  workName: string;
  track: string | null;
  toolWord: string;
  /** 작업 이름의 자리다. 링크를 둘 수 있게 펼치는 단추의 밖에 있다. */
  workSlot: ReactNode;
  isOpen: boolean;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
  onToggle: () => void;
}

export const SceneItem = ({
  scene: { targetName, pattern, next, nextPattern, after },
  time,
  workName,
  track,
  toolWord,
  workSlot,
  isOpen,
  ref,
  children,
  onToggle,
}: SceneItemProps) => (
  <article
    ref={ref}
    aria-label={`${time} ${workName}`}
    className={cn(
      "relative text-label",
      isOpen &&
        "before:absolute before:inset-y-0 before:left-0 before:z-1 before:w-0.5 before:bg-accent-ink",
    )}
  >
    <div className="relative px-4 py-2 hover:bg-surface-raised">
      <div className="flex h-6 items-center gap-2 pr-6">
        <span className="shrink-0 font-mono text-value-small text-ink">
          {time}
        </span>
        <span title={workName} className="min-w-0 truncate text-ink">
          {workSlot}
        </span>
        {track !== null && (
          <span
            title={track}
            className="min-w-0 shrink-2 truncate font-mono text-value-small text-ink-mute"
          >
            {track}
          </span>
        )}
      </div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="group/scene flex w-full cursor-pointer flex-col text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-ink"
      >
        <ChevronRight
          aria-hidden
          className="absolute top-3 right-4 size-4 stroke-[1.5] text-ink-body transition-transform duration-panel group-aria-expanded/scene:rotate-90"
        />
        <span className="flex h-5 w-full items-center gap-2 text-ink">
          <span className="shrink-0">{toolWord}</span>
          {targetName !== null && (
            <span
              title={targetName}
              className="min-w-0 truncate font-mono text-value-small"
            >
              {targetName}
            </span>
          )}
          <Pattern pattern={pattern} />
        </span>
        <span className="flex h-5 w-full items-center gap-2">
          <span className="shrink-0 text-ink-mute">다음 차례</span>
          <span
            className={cn(
              "shrink-0 text-ink",
              next === "blocked-again" && "font-semibold",
            )}
          >
            {NEXT_WORDS[next].word}
          </span>
          {nextPattern !== null && <Pattern pattern={nextPattern} />}
          {after === "still-blocked" && (
            <span className="shrink-0 font-semibold text-ink">
              {`· ${AFTER_WORDS[after]}`}
            </span>
          )}
        </span>
      </button>
    </div>
    {isOpen && (
      <div className="flex flex-col gap-3 px-4 pt-1 pb-3">{children}</div>
    )}
  </article>
);

const Pattern = ({ pattern }: { pattern: string }) =>
  pattern === "" ? (
    <span className="shrink-0 text-ink-mute">상세 없음</span>
  ) : (
    <span
      title={pattern}
      className="min-w-0 truncate font-mono text-value-small text-ink"
    >
      {pattern}
    </span>
  );
