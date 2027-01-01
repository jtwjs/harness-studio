import type { RuleGroup, RuleRow } from "@/shared/api";

const GROUP_WORDS: Record<RuleGroup, string> = {
  violated: "위반",
  kept: "지킴",
  "never-hit": "걸린 적 없음",
  "not-judged": "판정 없음",
};
const GROUPS: RuleGroup[] = ["violated", "kept", "never-hit", "not-judged"];

/** 글 규칙을 묶음마다 센다. */
export const judgedRules = (rows: RuleRow[]) => {
  const rules = rows.filter(({ kind }) => kind === "rule");

  return {
    judged: rules.filter(({ group }) => group !== "not-judged").length,
    total: rules.length,
    groups: GROUPS.map((key) => ({
      key,
      word: GROUP_WORDS[key],
      count: rules.filter(({ group }) => group === key).length,
    })),
  };
};
