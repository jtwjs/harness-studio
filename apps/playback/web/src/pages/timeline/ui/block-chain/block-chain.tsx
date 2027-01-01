import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";

import { formatClockSeconds } from "@/entities/day";
import {
  type ActionSource,
  AGAIN_WORD,
  BLOCKED_WORD,
  hookWord,
  NEXT_WORDS,
  type Piece,
  ruleQueries,
  SourceBoundary,
  withoutHookHead,
} from "@/entities/rule";
import type { DayAction, DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { IconButton } from "@/shared/ui/icon-button";
import { NoValue } from "@/shared/ui/no-value";
import { Skeleton } from "@/shared/ui/skeleton";

import { actionTitle } from "../../model/action-words";
import {
  blockedBeforeEnd,
  chainOf,
  type ChainStep,
  isSameHookAgain,
  namedHooks,
  placeInWork,
} from "../../model/block-chain";
import { sourceFailure, sourceLine } from "../../model/source-words";
import { FoldableText } from "../foldable-text";
import { SourceAction } from "../source-action";

const STEP_WORDS = {
  blocked: BLOCKED_WORD,
  "blocked-again": AGAIN_WORD,
  "blocked-other": NEXT_WORDS["blocked-other"].word,
  passed: NEXT_WORDS.success.word,
  failed: NEXT_WORDS.failure.word,
  running: "결과 없음",
  instruction: "지시",
} satisfies Record<ChainStep["kind"], string>;

const TITLE = "막힘의 이어짐";
const MOVE_BUTTON = "size-6 border-transparent disabled:border-transparent";

const hookNames = (hooks: string[]) => hooks.map(hookWord).join(" · ");

const stepKey = (step: ChainStep) =>
  step.kind === "instruction" ? step.at : step.action.call;

interface BlockChainProps {
  day: DayResponse;
  blockedAction: DayAction;
  onSelect: (action: DayAction) => void;
}

export const BlockChain = ({
  day,
  blockedAction,
  onSelect,
}: BlockChainProps) => {
  const [endRetries, setEndRetries] = useState(0);
  const { steps, later } = chainOf(day, blockedAction.call);
  const readByEnd = blockedBeforeEnd(steps);
  const openedHooks = hookNames(blockedAction.blocks.map(({ hook }) => hook));
  const { nth, total, previous, next } = placeInWork(
    day.actions,
    blockedAction,
  );

  return (
    <section className="flex flex-col gap-2 border-t border-line pt-2">
      <div className="flex h-7 items-center gap-2">
        <h3 className="shrink-0 text-heading text-ink">{TITLE}</h3>
        <span
          title={openedHooks}
          className="min-w-0 truncate font-mono text-value-small"
        >
          {openedHooks}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1 text-label text-ink-mute">
          이 작업의 막힘
          <IconButton
            label="앞 막힘"
            disabled={!previous}
            onClick={() => previous && onSelect(previous)}
            className={MOVE_BUTTON}
          >
            <ChevronLeft />
          </IconButton>
          <span className="font-mono text-value-small font-semibold text-ink">
            {`${nth}/${total}`}
          </span>
          <IconButton
            label="뒤 막힘"
            disabled={!next}
            onClick={() => next && onSelect(next)}
            className={MOVE_BUTTON}
          >
            <ChevronRight />
          </IconButton>
        </div>
      </div>
      <ol aria-label={TITLE}>
        {steps.map((step, index) => (
          <StepLine
            key={stepKey(step)}
            step={step}
            following={steps[index + 1]}
            hooks={hookNames(namedHooks(step, steps))}
          >
            <StepBody
              step={step}
              opened={blockedAction}
              readByEnd={readByEnd}
              endRetries={endRetries}
              onEndRetry={() => setEndRetries((count) => count + 1)}
            />
          </StepLine>
        ))}
      </ol>
      {later.map(({ hook, blocks }) => (
        <p key={hook} className="text-label wrap-anywhere">
          {`그 뒤로 이 작업에서 ${hook === "" ? "이름을 모르는 훅이" : `${hook}가`} 막은 것은 ${blocks}번이다`}
        </p>
      ))}
    </section>
  );
};

const isBlockedStep = ({ kind }: ChainStep) => kind.startsWith("blocked");

const StepLine = ({
  step,
  following,
  hooks,
  children,
}: {
  step: ChainStep;
  following: ChainStep | undefined;
  hooks: string;
  children: ReactNode;
}) => (
  <li className="relative flex flex-col gap-1 pb-3 pl-7 last:pb-0">
    {following && (
      <span
        aria-hidden
        className={cn(
          "absolute top-2 -bottom-2 left-2 -translate-x-1/2",
          isSameHookAgain(step, following)
            ? "w-1.25 border-x border-ink bg-device-hook"
            : "w-px bg-line-strong",
        )}
      />
    )}
    <span
      aria-hidden
      className={cn(
        "absolute top-2 left-2 -translate-1/2 rounded-full border",
        isBlockedStep(step)
          ? "size-3.25 border-ink bg-device-hook"
          : "size-2.25 border-line-control bg-surface",
      )}
    />
    <p className="flex min-w-0 items-center gap-2 text-label font-semibold text-ink">
      <span className="font-mono text-value-small">
        {formatClockSeconds(
          Date.parse(
            step.kind === "instruction" ? step.at : step.action.startedAt,
          ),
        )}
      </span>
      <span className="shrink-0">{STEP_WORDS[step.kind]}</span>
      {hooks !== "" && (
        <span
          title={hooks}
          className="min-w-0 truncate font-mono text-value-small"
        >
          {hooks}
        </span>
      )}
    </p>
    {children}
  </li>
);

const StepBody = ({
  step,
  opened,
  readByEnd,
  endRetries,
  onEndRetry,
}: {
  step: ChainStep;
  opened: DayAction;
  /** 끝 행동이 그 답을 읽는 막힘이다. */
  readByEnd: DayAction | undefined;
  /** `readByEnd`를 다시 시도한 횟수다. */
  endRetries: number;
  onEndRetry: () => void;
}) => {
  if (step.kind === "instruction") return null;

  const { action } = step;
  if (isBlockedStep(step)) {
    return (
      <SourceBoundary
        noteOf={sourceFailure}
        onRetry={action === readByEnd ? onEndRetry : undefined}
      >
        <BlockedBody action={action} isOpened={action === opened} />
      </SourceBoundary>
    );
  }

  if (!readByEnd) return null;

  return (
    <AsyncBoundary
      key={endRetries}
      pendingFallback={<Skeleton width={200} />}
      rejectedFallback={() => <OneLine text={actionTitle(action)} />}
    >
      <EndBody action={action} blockedCall={readByEnd.call} />
    </AsyncBoundary>
  );
};

const BlockedBody = ({
  action,
  isOpened,
}: {
  action: DayAction;
  isOpened: boolean;
}) => {
  const { data } = useSuspenseQuery(ruleQueries.source(action.call));
  const { blocked, said } = data;

  return (
    <BlockedSource
      source={blocked}
      said={"none" in said ? null : withoutHookHead(said)}
      isOpened={isOpened}
    />
  );
};

const BlockedSource = ({
  source,
  said,
  isOpened,
}: {
  source: ActionSource;
  /** 장치가 보인 글이다. 기록에 없으면 `null`이다. */
  said: Piece | null;
  isOpened: boolean;
}) => (
  <>
    {isOpened ? (
      <SourceAction source={source} />
    ) : (
      <OneLine text={sourceLine(source)} />
    )}
    {said && isOpened && <FoldableText name="글" piece={said} isProse />}
    {said && !isOpened && (
      <p title={said.text} className="line-clamp-3 text-label wrap-anywhere">
        {said.text}
      </p>
    )}
    {!said && <NoValue className="self-start">보인 글의 기록 없음</NoValue>}
  </>
);

/** 앞 막힘의 답에 다음 행동이 들어 있다. 따로 부르지 않고 그 답을 읽는다. */
const EndBody = ({
  action,
  blockedCall,
}: {
  action: DayAction;
  blockedCall: string;
}) => {
  const { data } = useSuspenseQuery(ruleQueries.source(blockedCall));

  return (
    <OneLine
      text={"none" in data.next ? actionTitle(action) : sourceLine(data.next)}
    />
  );
};

const OneLine = ({ text }: { text: string }) => (
  <code
    title={text}
    className="block truncate border-l-2 border-line-strong pl-2 font-mono text-value-small"
  >
    {text}
  </code>
);
