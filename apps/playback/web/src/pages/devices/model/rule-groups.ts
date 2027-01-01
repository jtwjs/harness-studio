import { type SortOrder, sortRows } from "@/entities/rule";
import type { RuleGroup, RuleRow } from "@/shared/api";

const GROUP_WORDS: Record<RuleGroup, string> = {
  violated: "위반",
  kept: "지킴",
  "never-hit": "걸린 적 없음",
  "not-judged": "판정 없음",
};
const GROUPS: RuleGroup[] = ["violated", "kept", "never-hit", "not-judged"];

export const VIOLATED_TITLE = "위반한 규칙";

type FoldedGroup = Exclude<RuleGroup, "violated">;

const FOLDED_TITLES: { key: FoldedGroup; title: string }[] = [
  { key: "kept", title: "지킨 규칙" },
  { key: "never-hit", title: GROUP_WORDS["never-hit"] },
  { key: "not-judged", title: GROUP_WORDS["not-judged"] },
];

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

export const ruleGroups = (rows: RuleRow[], order: SortOrder) => {
  const groupOf = (key: RuleGroup) =>
    sortRows(
      rows.filter(({ kind, group }) => kind === "rule" && group === key),
      order,
    );

  return {
    violated: groupOf("violated"),
    folded: FOLDED_TITLES.map((titled) => ({
      ...titled,
      rows: groupOf(titled.key),
    })),
  };
};

export const firstOpened = (
  { violated, folded }: ReturnType<typeof ruleGroups>,
  selectedRule: string | undefined,
): FoldedGroup[] => {
  const selected = folded.find(({ rows }) =>
    rows.some(({ id }) => id === selectedRule),
  );
  const first =
    violated.length === 0
      ? folded.find(({ rows }) => rows.length > 0)
      : undefined;
  const opened = selected ?? first;

  return opened ? [opened.key] : [];
};
