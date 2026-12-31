import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { buildWorkStages } from "./work-stages.ts";

type Input = Parameters<typeof buildWorkStages>[0];
type Note = Input["notes"][number];

const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour).getTime();
const iso = (day: number, hour: number) =>
  new Date(at(day, hour)).toISOString();
const note = (hour: number, over: Partial<Note> = {}): Note => ({
  repo: "sample-repo",
  track: "sample-track",
  branch: "feature/a",
  stage: "구현",
  todo: "만든 할 일",
  why: "만든 이유",
  atMs: at(1, hour),
  ...over,
});

const WORKS = [
  ["first", at(1, 9), "t:sample-track"],
  ["other", at(1, 10), "b:feature/b"],
  ["last", at(1, 11), "t:sample-track"],
  ["next-day", at(3, 0), "t:sample-track"],
  ["alone", at(3, 1), "s:sess-1"],
] as const;
const BRANCHES = new Map([
  ["feature/a", "t:sample-track"],
  ["feature/b", "b:feature/b"],
  ["feature/b--part", "b:feature/b"],
]);

const build = (work: string, notes: Note[] = []) =>
  buildWorkStages({
    project: "sample-repo",
    work,
    calls: WORKS.map(([call, atMs]) => ({ call, atMs })),
    workOf: new Map(WORKS.map(([call, , key]) => [call, key])),
    workOfBranch: (branch) =>
      branch === null ? null : (BRANCHES.get(branch) ?? null),
    notes,
  });
const hoursOf = (work: string, notes: Note[]) =>
  build(work, notes)?.starts.map((start) => new Date(start.at).getHours());

describe("작업 하나의 날과 단계", () => {
  it("그 작업의 행동이 있는 날마다 처음과 마지막 행동의 때를 낸다", () => {
    expect(build("t:sample-track")).toEqual({
      project: "sample-repo",
      work: "t:sample-track",
      days: [
        { day: "2026-12-01", startedAt: iso(1, 9), endedAt: iso(1, 11) },
        { day: "2026-12-03", startedAt: iso(3, 0), endedAt: iso(3, 0) },
      ],
      starts: [],
    });
  });

  context("그 작업의 행동이 없는 경우", () => {
    it("단계 줄이 있어도 null이다", () => {
      expect(build("t:gone", [note(9, { track: "gone" })])).toBeNull();
    });
  });

  context("같은 단계를 다시 시작했고 줄의 차례가 때와 다른 경우", () => {
    it("줄마다 하나씩 때의 차례로, 할 일과 이유를 그대로 낸다", () => {
      const starts = build("t:sample-track", [
        note(12, { todo: "할 일 없음", why: "이유 없음" }),
        note(9),
        note(10, { stage: "리뷰" }),
      ])?.starts;

      expect(starts).toEqual([
        {
          stage: "implement",
          at: iso(1, 9),
          todo: "만든 할 일",
          why: "만든 이유",
        },
        {
          stage: "review",
          at: iso(1, 10),
          todo: "만든 할 일",
          why: "만든 이유",
        },
        {
          stage: "implement",
          at: iso(1, 12),
          todo: "할 일 없음",
          why: "이유 없음",
        },
      ]);
    });
  });

  context("여섯 단계가 아닌 줄이 섞인 경우", () => {
    it("그 줄을 뺀다", () => {
      expect(
        hoursOf("t:sample-track", [
          note(9, { stage: "단계 밖" }),
          note(10, { stage: "모르는 단계" }),
          note(11),
        ]),
      ).toEqual([11]);
    });
  });

  context("트랙이 있는 줄과 없는 줄이 섞인 경우", () => {
    const notes = [
      note(9),
      note(10, { track: null }),
      note(11, { track: "other-track" }),
      note(12, { track: null, branch: null }),
      note(13, { track: null, branch: "feature/b" }),
      note(14, { branch: "feature/b--part" }),
      note(15, { track: null, branch: "feature/b2" }),
    ];

    it("트랙의 작업은 줄의 트랙으로, 트랙이 없는 줄은 브랜치로 찾는다", () => {
      expect(hoursOf("t:sample-track", notes)).toEqual([9, 10, 14]);
    });

    it("트랙이 없는 작업은 브랜치로 찾고 이름이 비슷하다고 잇지 않는다", () => {
      expect(hoursOf("b:feature/b", notes)).toEqual([13, 14]);
    });

    it("세션으로 묶인 작업은 비워 낸다", () => {
      expect(hoursOf("s:sess-1", notes)).toEqual([]);
    });
  });
});
