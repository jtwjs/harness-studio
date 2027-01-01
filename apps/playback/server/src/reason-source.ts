import type { RuleReasonsResponse } from "./contract.ts";
import type { Logs } from "./logs.ts";
import { isIn, type Range } from "./model/range.ts";
import { findPlacedVerdicts, isViolated } from "./model/rule-rows.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import { readSaidTexts, subagentFileOf } from "./sources/session-log.ts";

type Reason = RuleReasonsResponse["reasons"][number];
/** 한 판정 에이전트의 대화 기록에서 찾을 자리다. */
type Wanted = { call: string; file: string; places: string[] };

const NO_PLACE = "";

const findWanted = (
  { ruleLog, sessionFiles }: Pick<Logs, "ruleLog" | "sessionFiles">,
  rule: string,
  range: Range,
): Wanted[] => {
  const found = findPlacedVerdicts(
    ruleLog.judgments.filter((judgment) => judgment.rule === rule),
  )
    .filter(({ judgment }) => isViolated(judgment) && isIn(range, judgment))
    .flatMap(({ judgment: { call, session }, places }): Wanted[] => {
      const sessionFile = sessionFiles.get(session ?? "");
      if (call === null || sessionFile === undefined) return [];
      const file = subagentFileOf(sessionFile, call);

      return file === null
        ? []
        : [{ call, file, places: places.length === 0 ? [NO_PLACE] : places }];
    });

  return [...Map.groupBy(found, ({ file }) => file).values()].flatMap(
    ([first, ...rest]) =>
      first === undefined
        ? []
        : [
            {
              ...first,
              places: [
                ...new Set([first, ...rest].flatMap(({ places }) => places)),
              ],
            },
          ],
  );
};

const findReason = (
  lines: string[],
  rule: string,
  place: string,
): string | null => {
  const head = `어김 | ${rule} | ${place} | `;

  return (
    lines
      .filter((line) => line.startsWith(head))
      .map((line) => line.slice(head.length))
      .findLast((reason) => reason.trim() !== "") ?? null
  );
};

/** 까닭에는 대화의 글이 들어 있으니 부르는 쪽은 값을 담아 두지 않는다. */
export const readRuleReasons = async (
  logs: Pick<Logs, "ruleLog" | "sessionFiles">,
  rule: string,
  range: Range,
): Promise<RuleReasonsResponse> => {
  const reasons = await mapInBatches(
    findWanted(logs, rule, range),
    async ({ call, file, places }) => {
      const lines = (await readSaidTexts(file)).flatMap((text) =>
        text.split(/\r?\n/),
      );

      return places.flatMap((place): Reason[] => {
        const reason = findReason(lines, rule, place);

        return reason === null ? [] : [{ call, place, reason }];
      });
    },
  );

  return { reasons: reasons.flat() };
};
