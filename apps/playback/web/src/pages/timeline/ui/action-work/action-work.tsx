import { useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { SourceBoundary } from "@/entities/rule";

import { sourceFailure } from "../../model/source-words";
import { SourceAction } from "../source-action";

export const ActionWork = ({ call }: { call: string }) => (
  <section className="flex flex-col gap-2 border-t border-line pt-2">
    <h3 className="flex h-7 items-center text-heading text-ink">한 일</h3>
    <div className="min-h-9.5">
      <SourceBoundary noteOf={sourceFailure}>
        <ReceivedAction call={call} />
      </SourceBoundary>
    </div>
  </section>
);

const ReceivedAction = ({ call }: { call: string }) => {
  const { data } = useSuspenseQuery(dayQueries.actionSource(call));

  return <SourceAction source={data.action} />;
};
