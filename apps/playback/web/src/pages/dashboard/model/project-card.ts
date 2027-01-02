import { dayAt } from "@/entities/day";
import type { DashboardResponse } from "@/shared/api";

import { NONE_WORDS, UNREAD_RULES } from "../config/none-words";
import { rateWords } from "./rate-words";
import { shareOf } from "./share-of";

export type DashboardProject = DashboardResponse["projects"][number];
type CountedActions = Exclude<DashboardProject["actions"], { none: unknown }>;

/** 세션 기록을 다 읽지 못했으면 더 늦은 행동이 있을 수 있어, 아는 때가 있어도 `null`이다. */
export const lastActionMs = ({
  actions,
  lastActionAt,
}: DashboardProject): number | null => {
  if ("none" in actions && actions.none !== "no-record") return null;

  return "value" in lastActionAt ? Date.parse(lastActionAt.value) : null;
};

/** 누르면 열 날이다. 마지막으로 행동한 날을 모르면 `undefined`다. */
export const cardDay = (project: DashboardProject): string | undefined => {
  if (!("none" in project.actions)) return project.actions.lastDay;

  const atMs = lastActionMs(project);

  return atMs === null ? undefined : dayAt(atMs);
};

export const hasNoRecord = ({ actions }: DashboardProject): boolean =>
  "none" in actions && actions.none === "no-record";

export const isUnreadable = ({ actions }: DashboardProject): boolean =>
  "none" in actions && actions.none === "unreadable";

export const noRecordWords = ({ lastActionAt }: DashboardProject): string =>
  "none" in lastActionAt && lastActionAt.none === "no-record"
    ? NONE_WORDS["no-record"]
    : "이 기간의 기록 없음";

export const actionCount = ({ slots }: CountedActions): number =>
  slots.reduce((sum, slot) => sum + slot, 0);

export const workWords = (work: CountedActions["lastWork"]): string => {
  if (work.kind === "work") return work.name;

  return work.kind === "base" ? "기준 브랜치에서 한 일" : "브랜치 없이 한 일";
};

export const verdictWords = (verdicts: DashboardProject["verdicts"]) => {
  if ("none" in verdicts) {
    return {
      rate: NONE_WORDS[verdicts.none],
      counts: null,
      share: 0,
      noRule:
        verdicts.none === "unreadable" ? UNREAD_RULES : "판정한 규칙이 없어요",
    };
  }

  const { kept, violated } = verdicts;

  return {
    ...rateWords({ kept, violated }),
    share: shareOf(kept, kept + violated),
    noRule: "위반한 규칙이 없어요",
  };
};
