import type { WorkStagesResponse } from "../contract.ts";
import type { WorkLog } from "../sources/work-log.ts";
import { STAGE_KEYS } from "./action-stages.ts";
import { dayKey } from "./hook-rows.ts";
import { type PlacedWorks, readWorkKey } from "./works.ts";

type StageNote = WorkLog["stages"][number];
type CallTime = { call: string; atMs: number };

const isoOf = (ms: number) => new Date(ms).toISOString();

const daysOf = (calls: CallTime[]): WorkStagesResponse["days"] =>
  [...Map.groupBy(calls, ({ atMs }) => dayKey(new Date(atMs)))].flatMap(
    ([day, own]) => {
      const [first] = own;
      const last = own.at(-1);

      return first === undefined || last === undefined
        ? []
        : [{ day, startedAt: isoOf(first.atMs), endedAt: isoOf(last.atMs) }];
    },
  );

const createIsOwnNote = (
  work: string,
  workOfBranch: PlacedWorks["workOfBranch"],
) => {
  const key = readWorkKey(work);

  return ({ track, branch }: StageNote) =>
    key?.kind === "track" && track !== null
      ? track === key.name
      : workOfBranch(branch) === work;
};

const startsOf = (notes: StageNote[]): WorkStagesResponse["starts"] =>
  notes
    .toSorted((a, b) => a.atMs - b.atMs)
    .flatMap(({ stage: word, atMs, todo, why }) => {
      const stage = STAGE_KEYS.get(word);

      return stage === undefined ? [] : [{ stage, at: isoOf(atMs), todo, why }];
    });

/** 그 작업의 행동이 없으면 `null`이다. */
export const buildWorkStages = ({
  project,
  work,
  calls,
  workOf,
  workOfBranch,
  notes,
}: Pick<PlacedWorks, "workOf" | "workOfBranch"> & {
  project: string;
  work: string;
  /** 때의 차례다. */
  calls: CallTime[];
  /** 이 프로젝트의 것이다. */
  notes: StageNote[];
}): Omit<WorkStagesResponse, "measured"> | null => {
  const own = calls.filter(({ call }) => workOf.get(call) === work);
  if (own.length === 0) return null;

  return {
    project,
    work,
    days: daysOf(own),
    starts: startsOf(notes.filter(createIsOwnNote(work, workOfBranch))),
  };
};
