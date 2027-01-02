import { dayAt, shortDay } from "@/entities/day";
import type { DashboardResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

type Verdicts = Exclude<
  DashboardResponse["totals"]["verdicts"],
  { none: unknown }
>;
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
