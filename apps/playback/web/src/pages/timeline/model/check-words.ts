import { formatClockSeconds, STAGE_WORDS } from "@/entities/day";
import type { Check, DayAction } from "@/shared/api";

import {
  CHECK_NAME_WORDS,
  CHECK_OUTCOME_WORDS,
  CHECK_REASON_WORDS,
  NO_REASON_WORD,
  NOT_CHECKED_WORD,
  SHARED_REASON_WORDS,
} from "../config/check-words";
import { actionTitle } from "./action-words";
import type { CheckCount } from "./count-checks";
import type { StageLane } from "./stage-lanes";

const SEPARATOR = " · ";

const reasonWord = (name: string, reason: string) =>
  CHECK_REASON_WORDS.get(name)?.get(reason) ??
  SHARED_REASON_WORDS.get(reason) ??
  reason;

/** 까닭 여럿을 `+`로 이어 적는 게이트는 `gate`뿐이다. */
const splitReasons = ({ name, reason }: Check) => {
  if (reason === null) return [];

  return name === "gate" ? reason.split("+") : [reason];
};

export const checkName = ({ name }: Check): string =>
  CHECK_NAME_WORDS.get(name) ?? name;

export const checkTitle = (check: Check): string =>
  `${checkName(check)} ${CHECK_OUTCOME_WORDS[check.outcome]}`;

/** 까닭 줄을 두지 않으면 `null`이다. */
export const checkReason = (check: Check): string | null => {
  const words = splitReasons(check).map((reason) =>
    reasonWord(check.name, reason),
  );

  if (check.outcome === "error") {
    return [NOT_CHECKED_WORD, ...words].join(SEPARATOR);
  }
  if (words.length > 0) return words.join(SEPARATOR);

  return check.outcome === "blocked" ? NO_REASON_WORD : null;
};

export const checkGroupTitle = (checks: Check[]): string =>
  [...Map.groupBy(checks, checkTitle)]
    .map(([title, { length }]) => (length > 1 ? `${title} ${length}번` : title))
    .join(SEPARATOR);

/** 부른 행동을 모두 찾았으면 `null`이다. */
export const unlinkedWords = ({ ran, blocked }: CheckCount): string | null => {
  if (ran === 0) return null;

  return [
    `부른 행동을 못 찾음 ${ran}번`,
    ...(blocked > 0 ? [`막힘 ${blocked}번`] : []),
  ].join(SEPARATOR);
};

export type CheckWords = {
  title: string;
  /** 묶음이거나 까닭 줄을 두지 않으면 `null`이다. */
  reason: string | null;
  clock: string;
  place: string;
};

/** `last`는 묶음의 마지막 확인이고, 때와 부른 행동은 그것의 것이다. */
export const checkWords = (
  checks: Check[],
  last: { check: Check; lane: StageLane; action: DayAction },
): CheckWords => ({
  title: checkGroupTitle(checks),
  reason: checks.length > 1 ? null : checkReason(last.check),
  clock: formatClockSeconds(Date.parse(last.check.at)),
  place: `${[STAGE_WORDS[last.lane], actionTitle(last.action)].join(SEPARATOR)} (추정)`,
});

export type CheckLine = {
  id: string;
  clock: string;
  title: string;
  /** 까닭 줄을 두지 않으면 `null`이다. */
  reason: string | null;
};

/** `call`의 행동이 부른 확인이고, 받은 차례 그대로다. */
export const checkLines = (checks: Check[], call: string): CheckLine[] =>
  checks
    .filter((check) => check.call === call)
    .map((check, index) => ({
      id: `${check.at} ${index}`,
      clock: formatClockSeconds(Date.parse(check.at)),
      title: checkTitle(check),
      reason: checkReason(check),
    }));
