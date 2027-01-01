import { NO_COUNT_WORDS } from "@/entities/day";
import { type SortOrder, sortRows } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

export const DRIFTED_TITLE = "어긋난 작업 있음";

export const isUnrecorded = ({ blocked }: RuleRow): boolean =>
  "none" in blocked && blocked.none === "no-record";

/** 차례는 묶음 안에서만 바꾼다. 어느 훅인지 모르는 줄은 늘 같은 차례다. */
export const hookGroups = (rows: RuleRow[], order: SortOrder) => {
  const groupOf = (key: RuleRow["group"]) =>
    sortRows(
      rows.filter(({ kind, group }) => kind === "hook" && group === key),
      order,
    );

  return {
    drifted: groupOf("drifted"),
    notDrifted: groupOf("not-drifted"),
    quiet: groupOf("no-block"),
    unnamed: [
      ...rows.filter(({ kind }) => kind === "hook-outside"),
      ...rows.filter(({ kind }) => kind === "hook-unknown"),
    ],
  };
};

export const quietGroupWords = (quiet: RuleRow[]) => {
  const recorded = quiet.filter((row) => !isUnrecorded(row));
  const unrecorded = quiet.length - recorded.length;
  const countEver = (isCounted: (value: number) => boolean) =>
    recorded.filter(
      ({ blockedEver }) =>
        blockedEver !== null &&
        "value" in blockedEver &&
        isCounted(blockedEver.value),
    ).length;
  const spans = [
    { word: "이 기간", count: countEver((value) => value > 0) },
    { word: "읽은 모든 기간", count: countEver((value) => value === 0) },
  ];

  return {
    recorded: recorded.length,
    unrecorded,
    spans: spans
      .filter(({ count }) => unrecorded === 0 || count > 0)
      .map(({ word, count }) => `${word} ${formatCount(count)}`)
      .join(" · "),
  };
};

/** `isPast`는 고른 기간의 뒤에도 읽은 날이 있다는 뜻이다. */
export const quietWords = (
  row: RuleRow,
  { isPast }: { isPast: boolean },
): string => {
  if (isUnrecorded(row)) return NO_COUNT_WORDS["no-record"];

  const { blockedEver } = row;
  if (blockedEver === null || !("value" in blockedEver)) return "이 기간";
  if (blockedEver.value === 0) return "읽은 모든 기간";

  return `이 기간 · ${isPast ? "다른 때" : "전에"} ${formatCount(blockedEver.value)}번 막았다`;
};

export const hasNeverRun = ({ ran }: RuleRow): boolean =>
  ran !== null && "value" in ran && ran.value === 0;

/** 목록에 없는 프로젝트면 열쇠를 그대로 준다. */
export const projectNameIn = (
  projects: { key: string; name: string }[],
  project: string,
): string => projects.find(({ key }) => key === project)?.name ?? project;

/** 가장 많이 막은 프로젝트 하나와 나머지의 합이다. */
export const projectWords = (
  { byProject }: RuleRow,
  nameOf: (project: string) => string,
): string => {
  const [most, ...others] = byProject;
  if (!most) return "";

  const words = `${nameOf(most.project)} ${formatCount(most.blocked)}`;
  const rest = others.reduce((sum, { blocked }) => sum + blocked, 0);

  return rest === 0 ? words : `${words} · 나머지 ${formatCount(rest)}`;
};
