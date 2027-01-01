import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { toolWordOf } from "@/entities/day";
import {
  cutNoteOf,
  ruleQueries,
  SourceBlock,
  SourceBoundary,
  withoutHookHead,
} from "@/entities/rule";
import type { SceneSourceResponse } from "@/shared/api";
import { NoValue } from "@/shared/ui/no-value";
import { TextBlock } from "@/shared/ui/text-block";

import { NO_NEXT_WORDS, sourceFailure } from "../../model/scene-words";

interface SceneBodyProps {
  /** 부른 번호다. 기록에 없으면 `null`이다. */
  call: string | null;
}

export const SceneBody = ({ call }: SceneBodyProps) =>
  call === null ? (
    <p className="text-ink">부른 번호가 없어 원문을 찾지 못했다</p>
  ) : (
    <SourceBoundary noteOf={sourceFailure}>
      <ReceivedScene call={call} />
    </SourceBoundary>
  );

const ReceivedScene = ({ call }: { call: string }) => {
  const { data } = useSuspenseQuery({
    ...ruleQueries.source(call),
    // 다음 행동이 아직 없는 장면만 다시 펼칠 때 새로 받는다. 나머지 원문은 바뀌지 않는다.
    staleTime: ({ state: { data: received } }) =>
      received && isWaitingNext(received) ? 0 : Infinity,
  });
  const { blocked, said, next } = data;

  return (
    <>
      <Part name="막힌 행동">
        <SourceBlock source={blocked} toolWord={toolWordOf(blocked.tool)} />
      </Part>
      <Part name="보인 글">
        {"none" in said ? (
          <NoValue className="self-start">보인 글의 기록 없음</NoValue>
        ) : (
          <TextBlock
            text={withoutHookHead(said).text}
            cutNote={cutNoteOf(withoutHookHead(said))}
            isProse
            expandLabel={(restCount) => `나머지 ${restCount}줄 보기`}
            collapseLabel="접기"
          />
        )}
      </Part>
      <Part name="다음 행동">
        {"none" in next ? (
          <p className="text-ink">{NO_NEXT_WORDS[next.none]}</p>
        ) : (
          <SourceBlock source={next} toolWord={toolWordOf(next.tool)} />
        )}
      </Part>
    </>
  );
};

const isWaitingNext = ({ next }: SceneSourceResponse) =>
  "none" in next && next.none === "running";

const Part = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1 not-first:pt-2">
    <h4 className="text-label text-ink-mute">{name}</h4>
    {children}
  </div>
);
