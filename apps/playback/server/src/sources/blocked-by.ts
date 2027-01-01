import { isRemovedBlock, isRemovedHook } from "./removed-hooks.ts";

export type BlockedBy =
  | { via: "file"; hook: string; from: "harness" | "other-plugin" | "own" }
  | { via: "name"; hook: string }
  | { via: "text"; hook: string }
  | { via: "outside" }
  | { via: "unknown" };

const HEAD_LENGTH = 300;
const HEAD = /^PreToolUse:\S+ hook error: \[(?<source>[\s\S]*?)\]: /;
const HOOK_FILE = /\/hooks\/(?<hook>[\w-]+)\.(?:sh|py)(?!\w)/;
const BLOCK_MARK = /^🚫\s*/u;
/** 이름의 꼴만 받는다. 넓히면 안내 글의 문장이 색인에 남는다. */
const LEADING_NAME = /^\[(?<hook>[\w-]+)\]/;

const NOTICE = /^(?:\[(?<pattern>[\w-]+)\] )?차단됨: (?<body>[\s\S]*)$/;

/** 글 머리에 훅의 이름 대신 막는 패턴의 id를 적거나 아무 이름도 적지 않는 하네스 훅의 안내 글이다. */
const NOTICES: { hook: string; patterns: string[]; openings: string[] }[] = [
  {
    hook: "block-dangerous-bash",
    patterns: [
      "protected-force-push",
      "reset-hard",
      "reset-hard-remote",
      "protected-branch-delete",
      "commit-no-verify",
      "push-no-verify",
      "rm-rf-root-home",
      "secret-file-read",
    ],
    openings: [
      "git push --no-verify",
      "git reset --hard",
      "rm -rf",
      "main/develop force push",
      "main/master/develop force push",
      "보호 브랜치 강제 삭제",
      "git commit --no-verify",
      "비밀 파일 내용 출력",
      "리뷰 체크는 리뷰가 끝날 때",
      "[review-status-direct]",
      "머지 명령 꼴이 다르다",
      "머지 명령이 아닌 글에",
      "자동 머지 조건 미충족",
      "지휘 자리에서는",
      "다른 세션 검사",
    ],
  },
  {
    hook: "identifier-check",
    patterns: [],
    openings: [
      "내보낼 글에 개인 식별자가 있다",
      "본문 파일 경로에",
      "identifier-check 오류",
      "한 명령 안에서 커밋을 만든 뒤",
      "gh 글쓰기를",
    ],
  },
  {
    hook: "worktree-guard",
    patterns: [],
    openings: ["워크트리 밖에 쓰려 한다"],
  },
];

const hookByNotice = (opening: string): string | null => {
  const notice = NOTICE.exec(opening)?.groups;
  if (notice === undefined) return null;
  const { pattern, body = "" } = notice;
  const found = NOTICES.find(({ patterns, openings }) =>
    pattern === undefined
      ? openings.some((start) => body.startsWith(start))
      : patterns.includes(pattern),
  );

  return found?.hook ?? null;
};

const originOf = (source: string) => {
  if (source.includes("/claude-harness/")) return "harness";

  return source.includes("/plugins/") ? "other-plugin" : "own";
};

const byMessage = (message: string, outsidePhrases: string[]): BlockedBy => {
  if (outsidePhrases.some((phrase) => message.includes(phrase))) {
    return { via: "outside" };
  }

  const opening = message.replace(BLOCK_MARK, "");
  const known = hookByNotice(opening);
  if (known !== null) return { via: "text", hook: known };

  const { hook } = LEADING_NAME.exec(opening)?.groups ?? {};

  return hook === undefined ? { via: "unknown" } : { via: "name", hook };
};

/** 훅이 막은 결과가 아니거나 지운 훅이 막았으면 `null`이다. */
export const readBlockedBy = (
  text: string,
  outsidePhrases: string[],
): BlockedBy | null => {
  const head = HEAD.exec(text.slice(0, HEAD_LENGTH));
  if (head === null) return null;

  const source = head.groups?.source ?? "";
  const { hook } = HOOK_FILE.exec(source)?.groups ?? {};
  if (hook !== undefined) {
    return isRemovedHook(hook)
      ? null
      : { via: "file", hook, from: originOf(source) };
  }

  const message = text.slice(head[0].length);

  return isRemovedBlock(message) ? null : byMessage(message, outsidePhrases);
};
