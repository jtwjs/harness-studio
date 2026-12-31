import type { ComponentProps } from "react";

import type { SceneItem } from "@/entities/rule";

export type SceneText = {
  type: "text";
  label: string;
  text: string;
  isProse?: boolean;
  cutNote?: string;
};

export type SceneFold = {
  type: "fold";
  label: string;
  summary?: string;
  /** 접힌 단추에 적는 내용의 이름이다. */
  contentName: string;
  size: string;
  texts: { label?: string; text: string }[];
};

export type SceneSample = Pick<
  ComponentProps<typeof SceneItem>,
  "block" | "after"
> & {
  name: string;
  isOpenAtFirst: boolean;
  parts: (SceneText | SceneFold)[];
};

const COMMIT = 'git commit -m "update list"';
const SECRET_FILE = [
  "export const sample = {",
  '  name: "list",',
  '  token: "sample-value",',
  "};",
].join("\n");

const linesOf = (count: number) =>
  Array.from({ length: count }, (_, index) => `sample line ${index + 1}`);

const LONG_LINE = `git add ${Array.from(
  { length: 55 },
  (_, index) => `src/list/sample-file-${String(index + 1).padStart(2, "0")}.ts`,
).join(" ")}`;

const FILE_BLOCK = {
  time: "13:12:40",
  pattern: "secret-in-file",
  tool: "Write",
  order: "첫 차단",
};
const BLOCK = {
  time: "13:12:40",
  pattern: "staged-file",
  tool: "Bash",
  order: "첫 차단",
};
const SUCCESS = { kind: "passed", word: "성공" } as const;

const commandOf = (text: string): SceneText => ({
  type: "text",
  label: "막힌 명령의 원문",
  text,
});
const reasonOf = (text: string): SceneText => ({
  type: "text",
  label: "막을 때 보인 글",
  text,
  isProse: true,
});
const nextOf = (text: string): SceneText => ({
  type: "text",
  label: "다음에 부른 명령",
  text,
});
const noNextOf = (text: string): SceneText => ({
  type: "text",
  label: "다음 행동",
  text,
  isProse: true,
});

const STAGED_REASON = reasonOf("파일을 경로로 적어 담은 뒤 커밋한다");
const SECRET_REASON = reasonOf(
  "비밀값으로 보이는 글자가 있다. 지운 뒤 다시 쓴다",
);
const NEXT_COMMIT = nextOf(`${COMMIT} -- src/list.tsx`);

export const SCENE_SAMPLES: SceneSample[] = [
  {
    name: "접은 것",
    isOpenAtFirst: false,
    block: BLOCK,
    after: {
      kind: "blocked",
      word: "또 차단",
      next: { pattern: "staged-file", isMissing: false },
    },
    parts: [commandOf(COMMIT), STAGED_REASON, NEXT_COMMIT],
  },
  {
    name: "명령을 펼친 것",
    isOpenAtFirst: true,
    block: { ...BLOCK, order: "2번째" },
    after: {
      kind: "blocked",
      word: "또 차단",
      next: { pattern: "commit-message", isMissing: false },
    },
    parts: [commandOf(COMMIT), STAGED_REASON, NEXT_COMMIT],
  },
  {
    name: "파일 쓰기와 파일 고치기",
    isOpenAtFirst: true,
    block: FILE_BLOCK,
    after: SUCCESS,
    parts: [
      {
        type: "fold",
        label: "막힌 행동 · Write",
        summary: "config/sample.ts",
        contentName: "쓴 내용",
        size: `${SECRET_FILE.length}자`,
        texts: [{ text: SECRET_FILE }],
      },
      SECRET_REASON,
      {
        type: "fold",
        label: "다음 행동 · Edit",
        summary: "config/sample.ts",
        contentName: "고친 내용",
        size: "앞 22자 · 뒤 25자",
        texts: [
          { label: "고치기 전", text: 'token: "sample-value",' },
          { label: "고친 뒤", text: 'token: readEnv("SAMPLE"),' },
        ],
      },
    ],
  },
  {
    name: "파일 읽기와 범위",
    isOpenAtFirst: true,
    block: BLOCK,
    after: SUCCESS,
    parts: [
      commandOf(COMMIT),
      STAGED_REASON,
      {
        type: "text",
        label: "다음 행동 · Read",
        text: "docs/guide/commit.md · 41번째 줄부터 80줄",
      },
    ],
  },
  {
    name: "경로가 없는 도구",
    isOpenAtFirst: true,
    block: BLOCK,
    after: SUCCESS,
    parts: [
      commandOf(COMMIT),
      STAGED_REASON,
      {
        type: "fold",
        label: "다음 행동 · Skill",
        contentName: "도구에 준 값",
        size: "19자",
        texts: [{ text: '{"skill": "commit"}' }],
      },
    ],
  },
  {
    name: "보인 글 없음",
    isOpenAtFirst: true,
    block: BLOCK,
    after: SUCCESS,
    parts: [
      commandOf(COMMIT),
      reasonOf("막힌 결과가 기록에 없어 글을 찾지 못했다"),
      nextOf("git add src/list.tsx"),
    ],
  },
  {
    name: "다음 행동 없음 · 행동이 없다",
    isOpenAtFirst: true,
    block: BLOCK,
    after: { kind: "neutral", word: "행동 없음" },
    parts: [
      commandOf(COMMIT),
      STAGED_REASON,
      noNextOf("막힌 뒤에 한 행동이 기록에 없다"),
    ],
  },
  {
    name: "다음 행동 없음 · 아직 돈다",
    isOpenAtFirst: true,
    block: BLOCK,
    after: { kind: "running", word: "진행 중" },
    parts: [
      commandOf(COMMIT),
      STAGED_REASON,
      noNextOf("막힌 뒤에 한 행동이 아직 없다"),
    ],
  },
  {
    name: "다음 행동 없음 · 사용자가 먼저 말했다",
    isOpenAtFirst: true,
    block: BLOCK,
    after: { kind: "neutral", word: "사용자 개입" },
    parts: [
      commandOf(COMMIT),
      STAGED_REASON,
      noNextOf("막힌 뒤에 사용자가 먼저 말했다"),
    ],
  },
  {
    name: "여덟 줄이 넘는 글",
    isOpenAtFirst: true,
    block: BLOCK,
    after: SUCCESS,
    parts: [
      commandOf(["cat > notes.md <<EOF", ...linesOf(16), "EOF"].join("\n")),
      STAGED_REASON,
      nextOf("git add notes.md"),
    ],
  },
  {
    name: "한 줄이 아주 긴 명령",
    isOpenAtFirst: true,
    block: BLOCK,
    after: SUCCESS,
    parts: [commandOf(LONG_LINE), STAGED_REASON, NEXT_COMMIT],
  },
  {
    name: "잘린 글 · 다 펴면 끝에 알린다",
    isOpenAtFirst: true,
    block: BLOCK,
    after: { kind: null, word: "기록 없음" },
    parts: [
      {
        ...commandOf(linesOf(800).join("\n").slice(0, 8000)),
        cutNote: "앞 8,000자만 보인다. 전체는 12,480자다",
      },
      STAGED_REASON,
    ],
  },
];
