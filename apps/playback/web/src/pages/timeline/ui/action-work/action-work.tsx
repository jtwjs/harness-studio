import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";

import { ReceivedSource } from "../received-source";
import { SourceAction } from "../source-action";

export const ActionWork = ({ call }: { call: string }) => {
  const query = useQuery(dayQueries.actionSource(call));

  return (
    <section className="flex flex-col gap-2 border-t border-line pt-2">
      <h3 className="flex h-7 items-center text-heading text-ink">한 일</h3>
      <div className="min-h-9.5">
        <ReceivedSource query={query}>
          {({ action }) => <SourceAction source={action} />}
        </ReceivedSource>
      </div>
    </section>
  );
};
