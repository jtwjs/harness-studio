import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries } from "@/entities/day";
import {
  type ActionSource,
  ruleQueries,
  SourceBoundary,
} from "@/entities/rule";
import type { DayAction } from "@/shared/api";
import { LinkButton } from "@/shared/ui/link-button";

import { isSourceOpenAtFirst } from "../../model/action-title";
import { sourceFailure, sourceToggleWords } from "../../model/source-words";
import { SourceAction } from "../source-action";

/** 다른 행동을 열면 `key`를 바꿔 처음 꼴로 되돌린다. */
export const ActionWork = ({ action }: { action: DayAction }) => (
  <section aria-label="원문" className="min-h-9 border-t border-line pt-3">
    <SourceBoundary noteOf={sourceFailure}>
      {action.blocks.length > 0 ? (
        <BlockedWork action={action} />
      ) : (
        <PassedWork action={action} />
      )}
    </SourceBoundary>
  </section>
);

const PassedWork = ({ action }: { action: DayAction }) => {
  const { data } = useSuspenseQuery(dayQueries.actionSource(action.call));

  return (
    <FoldedSource
      source={data.action}
      isOpenAtFirst={isSourceOpenAtFirst(action, data)}
    />
  );
};

const BlockedWork = ({ action }: { action: DayAction }) => {
  const { data } = useSuspenseQuery(ruleQueries.source(action.call));

  return (
    <FoldedSource
      source={data.blocked}
      isOpenAtFirst={isSourceOpenAtFirst(action, data)}
    />
  );
};

const FoldedSource = ({
  source,
  isOpenAtFirst,
}: {
  source: ActionSource;
  isOpenAtFirst: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);

  return (
    <div className="flex flex-col gap-1">
      <LinkButton
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="-ml-1 self-start"
      >
        {sourceToggleWords(source, isOpen)}
      </LinkButton>
      {isOpen && <SourceAction source={source} />}
    </div>
  );
};
