import type { RuleRow } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import { judgedRules } from "../../model/rule-groups";
import { TailCounts } from "../tail-counts";

interface JudgedRulesProps {
  /** 받는 중이면 `null`이다. */
  rows: RuleRow[] | null;
  /** 그래프의 오른쪽에 설 때의 폭(px)이다. 그래프 아래에 쌓으면 없다. */
  width?: number;
}

export const JudgedRules = ({ rows, width }: JudgedRulesProps) => {
  const counted = rows && judgedRules(rows);

  return (
    <TailCounts
      title="판정된 규칙"
      note={
        counted
          ? `${formatCount(counted.judged)}/${formatCount(counted.total)}`
          : undefined
      }
      items={counted && counted.groups}
      width={width}
    />
  );
};
