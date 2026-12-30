import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { formatClockSeconds, toolWordOf } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { DayAction, DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { IconButton } from "@/shared/ui/icon-button";
import { LinkButton } from "@/shared/ui/link-button";
import { NoValue } from "@/shared/ui/no-value";
import { Skeleton } from "@/shared/ui/skeleton";

import { hookWord } from "../../model/action-words";
import {
  chainOf,
  type ChainStep,
  isSameHookAgain,
  placeInWork,
} from "../../model/block-chain";
import { failureReason } from "../../model/failure-reason";
import { sourceLine, withoutHookHead } from "../../model/source-words";
import { SourceAction } from "../source-action";

const STEP_WORDS = {
  blocked: "막힘",
  "blocked-again": "또 막힘",
  "blocked-other": "다른 훅에 막힘",
  passed: "통과",
  failed: "실패",
  running: "결과 없음",
  instruction: "지시",
} satisfies Record<ChainStep["kind"], string>;

const TITLE = "막힘의 이어짐";
const MOVE_BUTTON = "size-6 border-transparent disabled:border-transparent";

const hookNames = ({ blocks }: DayAction) =>
  blocks.map(({ hook }) => hookWord(hook)).join(" · ");

const stepKey = (step: ChainStep) =>
  step.kind === "instruction" ? step.at : step.action.call;

interface BlockChainProps {
  day: DayResponse;
  /** 막힌 행동이다. */
  action: DayAction;
  onSelect: (action: DayAction) => void;
}

export const BlockChain = ({ day, action, onSelect }: BlockChainProps) => {
  const { steps, later } = chainOf(day, action.call);
  const { nth, total, previous, next } = placeInWork(day.actions, action);

  return (
    <section className="flex flex-col gap-2 border-t border-line pt-2">
      <div className="flex h-7 items-center gap-2">
        <h3 className="shrink-0 text-heading text-ink">{TITLE}</h3>
        <span
          title={hookNames(action)}
          className="min-w-0 truncate font-mono text-value-small"
        >
          {hookNames(action)}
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
          >
            <StepBody step={step} steps={steps} opened={action} />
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
  children,
}: {
  step: ChainStep;
  following: ChainStep | undefined;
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
      {step.kind === "blocked-other" && (
        <span
          title={hookNames(step.action)}
          className="min-w-0 truncate font-mono text-value-small"
        >
          {hookNames(step.action)}
        </span>
      )}
    </p>
    {children}
  </li>
);

const StepBody = ({
  step,
  steps,
  opened,
}: {
  step: ChainStep;
  steps: ChainStep[];
  opened: DayAction;
}) => {
  if (step.kind === "instruction") return null;

  const { action } = step;
  if (isBlockedStep(step)) {
    return <BlockedBody action={action} isOpened={action === opened} />;
  }

  const before = steps.findLast(
    (own) => own.kind !== "instruction" && own.action.nextCall === action.call,
  );

  return before && before.kind !== "instruction" ? (
    <EndBody action={action} blockedCall={before.action.call} />
  ) : null;
};

const BlockedBody = ({
  action,
  isOpened,
}: {
  action: DayAction;
  isOpened: boolean;
}) => {
  const { data, error, isPending, refetch } = useQuery(
    ruleQueries.source(action.call),
  );

  if (isPending) return <Skeleton width={200} />;
  if (!data) {
    return (
      <div className="flex flex-col items-start text-label">
        <p className="text-ink">원문을 받지 못했다</p>
        <p className="wrap-anywhere">{failureReason(error)}</p>
        <LinkButton onClick={() => void refetch()} className="-ml-1">
          다시 시도
        </LinkButton>
      </div>
    );
  }

  const said = "none" in data.said ? null : withoutHookHead(data.said);

  return (
    <>
      {isOpened ? (
        <SourceAction source={data.blocked} said={said} />
      ) : (
        <>
          <OneLine text={sourceLine(data.blocked)} />
          {said && (
            <p
              title={said.text}
              className="line-clamp-3 text-label wrap-anywhere"
            >
              {said.text}
            </p>
          )}
        </>
      )}
      {!said && <NoValue className="self-start">보인 글의 기록 없음</NoValue>}
    </>
  );
};

/** 앞 막힘의 답에 다음 행동이 들어 있다. 따로 부르지 않고 그 답을 읽는다. */
const EndBody = ({
  action,
  blockedCall,
}: {
  action: DayAction;
  blockedCall: string;
}) => {
  const { data, isPending } = useQuery({
    ...ruleQueries.source(blockedCall),
    enabled: false,
  });

  if (isPending) return <Skeleton width={200} />;

  return (
    <OneLine
      text={
        data && !("none" in data.next)
          ? sourceLine(data.next)
          : [toolWordOf(action.tool), action.targetName]
              .filter((word) => word !== null)
              .join(" ")
      }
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
