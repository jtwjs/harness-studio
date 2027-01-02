import { dayAt, shortDay } from "@/entities/day";
import type { DashboardResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import { UNREAD_RULE_FILES, UNREAD_RULES } from "../config/none-words";

type TotalVerdicts = DashboardResponse["totals"]["verdicts"];
type Verdicts = Exclude<TotalVerdicts, { none: unknown }>;
type Recorded = Pick<DashboardResponse, "days" | "firstDay" | "firstVerdictAt">;

/** 규칙 기록이 기간의 첫날보다 늦게 시작됐을 때만 준다. */
const startedWords = ({ days, firstDay, firstVerdictAt }: Recorded) => {
  if (days === 1 || firstVerdictAt === null) return null;

  const startedDay = dayAt(Date.parse(firstVerdictAt));

  return startedDay > firstDay ? `${shortDay(startedDay)}부터` : null;
};

const joined = (words: (string | null)[]) =>
  words.filter((word) => word !== null).join(" · ");

/** 좁은 칸에는 시작된 날이 있으면 위반의 수를 뺀다. */
export const verdictNotes = (
  { violated, projects }: Verdicts,
  recorded: Recorded,
) => {
  const started = startedWords(recorded);
  const violations = `위반 ${formatCount(violated)}`;

  return {
    roomy: joined([violations, `프로젝트 ${projects}개의 판정`, started]),
    tight: joined([`프로젝트 ${projects}개`, started ?? violations]),
  };
};

/** 「판정된 규칙」을 못 읽은 까닭이다. 규칙 기록을 못 읽으면 준수율도 못 읽음이다. */
export const unreadJudgedNote = (verdicts: TotalVerdicts) =>
  "none" in verdicts && verdicts.none === "unreadable"
    ? UNREAD_RULES
    : UNREAD_RULE_FILES;
