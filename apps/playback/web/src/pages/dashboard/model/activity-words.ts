import { dayAt, formatClock, shortDay } from "@/entities/day";
import type { DashboardResponse, PeriodDays } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import { NONE_WORDS } from "../config/none-words";
import type { ActivityBar } from "./activity-plot";
import { isUnreadable } from "./project-card";
import { shareOf } from "./share-of";

const DATE_STEP = { wide: 5, narrow: 7 };
const HOUR_STEP = 3;

type Measured = Pick<
  DashboardResponse,
  "days" | "lastDay" | "firstActionAt" | "measured" | "projects"
>;

export const barWords = ({ startMs }: ActivityBar, days: PeriodDays): string =>
  days === 1 ? `${new Date(startMs).getHours()}시` : shortDay(dayAt(startMs));

export const hasBarWords = (
  index: number,
  { days, isNarrowWindow }: { days: PeriodDays; isNarrowWindow: boolean },
): boolean => {
  if (days === 7) return true;
  if (days === 1) return index % HOUR_STEP === 0;

  return index % (isNarrowWindow ? DATE_STEP.narrow : DATE_STEP.wide) === 0;
};

export const tableCellWords = (
  { state }: ActivityBar,
  count: number | undefined,
): string => {
  if (state === "no-record") return NONE_WORDS["no-record"];

  return state === "to-come" ? "아직 오지 않음" : formatCount(count ?? 0);
};

const sinceWords = (
  { days, firstActionAt }: Measured,
  bars: ActivityBar[],
): string | null => {
  const isStartedLate =
    bars.some(({ state }) => state === "no-record") &&
    bars.some(({ state }) => state === "counted");
  if (!isStartedLate || firstActionAt === null) return null;

  const firstMs = Date.parse(firstActionAt);

  return `${days === 1 ? formatClock(firstMs) : shortDay(dayAt(firstMs))}부터`;
};

const untilWords = ({ lastDay, measured }: Measured): string | null => {
  const readMs = Date.parse(measured.readAt);

  return dayAt(readMs) === lastDay
    ? `${shortDay(lastDay)}은 ${formatClock(readMs)}까지`
    : null;
};

const missingWords = ({ projects }: Measured): string | null => {
  const names = projects.filter(isUnreadable).map(({ name }) => name);

  return names.length === 0 ? null : `${names.join(", ")} 빠짐`;
};

export const activityNote = (
  answer: Measured,
  { bars, hasLines }: { bars: ActivityBar[]; hasLines: boolean },
): string =>
  [
    answer.days === 1 ? "한 시간의 행동 수" : "하루의 행동 수",
    hasLines ? "막대는 합계, 선은 프로젝트" : null,
    sinceWords(answer, bars),
    untilWords(answer),
    missingWords(answer),
  ]
    .filter((words) => words !== null)
    .join(" · ");

/** 다 읽기 전에는 100이 되지 않는다. 파일의 수를 모르면 `null`이다. */
export const readPercent = (
  index: { readFiles: number; totalFiles: number } | undefined,
): number | null =>
  index === undefined || index.totalFiles === 0
    ? null
    : Math.floor(shareOf(index.readFiles, index.totalFiles) * 100);
