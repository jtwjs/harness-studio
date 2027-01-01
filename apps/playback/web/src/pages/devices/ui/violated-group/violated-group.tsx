import { hashKey, useQuery, useSuspenseQuery } from "@tanstack/react-query";

import type { ruleQueries } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { RetryNote } from "@/shared/ui/retry-note";
import { failureReason } from "@/widgets/app-shell";

import {
  placesWithReasons,
  REASON_FAILED,
  type RuleVerdict,
} from "../../model/rule-verdicts";
import { VerdictGroup } from "../verdict-group";
import { VerdictPlaces } from "../verdict-places";

type ReasonsQuery = ReturnType<typeof ruleQueries.reasons>;

interface ViolatedGroupProps {
  title: string;
  verdicts: RuleVerdict[];
  reasonsQuery: ReasonsQuery;
}

/** 줄을 경계 밖에 두어, 까닭을 기다리는 동안 편 것이 까닭이 온 뒤에도 남는다. */
export const ViolatedGroup = ({
  title,
  verdicts,
  reasonsQuery,
}: ViolatedGroupProps) => {
  // 까닭은 아래의 `ReasonsReceiver`가 받고, 여기서는 받은 것을 읽기만 한다.
  const { data, isFetching, isFetched, isError } = useQuery({
    ...reasonsQuery,
    enabled: false,
  });
  const received = { reasons: data?.reasons, isFetching, isFetched, isError };

  return (
    <VerdictGroup
      title={title}
      verdicts={verdicts}
      noteSlot={
        <AsyncBoundary
          key={hashKey(reasonsQuery.queryKey)}
          pendingFallback={null}
          rejectedFallback={({ error, reset, isRetrying }) => (
            <div className="px-4 pb-2">
              <RetryNote
                title={REASON_FAILED}
                reason={failureReason(error)}
                isRetrying={isRetrying}
                onRetry={reset}
              />
            </div>
          )}
        >
          <ReasonsReceiver query={reasonsQuery} />
        </AsyncBoundary>
      }
      detailOf={(verdict) => (
        <VerdictPlaces places={placesWithReasons(verdict, received)} />
      )}
    />
  );
};

const ReasonsReceiver = ({ query }: { query: ReasonsQuery }) => {
  useSuspenseQuery(query);

  return null;
};
