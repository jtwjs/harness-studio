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

/** 글에 이름을 적지 않는 하네스 훅의 안내 글이다. */
const HOOK_BY_OPENING: { opening: string; hook: string }[] = [
  {
    opening: "차단됨: 내보낼 글에 개인 식별자가 있다",
    hook: "identifier-check",
  },
  { opening: "차단됨: git push --no-verify", hook: "block-dangerous-bash" },
  { opening: "차단됨: git reset --hard", hook: "block-dangerous-bash" },
];

const originOf = (source: string) => {
  if (source.includes("/claude-harness/")) return "harness";

  return source.includes("/plugins/") ? "other-plugin" : "own";
};

const byMessage = (message: string, outsidePhrases: string[]): BlockedBy => {
  if (outsidePhrases.some((phrase) => message.includes(phrase))) {
    return { via: "outside" };
  }

  const opening = message.replace(BLOCK_MARK, "");
  const name = LEADING_NAME.exec(opening)?.groups?.hook;
  if (name !== undefined) return { via: "name", hook: name };

  const known = HOOK_BY_OPENING.find((entry) =>
    opening.startsWith(entry.opening),
  );

  return known ? { via: "text", hook: known.hook } : { via: "unknown" };
};

/** 훅이 막은 결과가 아니거나 지운 훅이 막았으면 `null`이다. */
export const readBlockedBy = (
  text: string,
  outsidePhrases: string[],
): BlockedBy | null => {
  const head = HEAD.exec(text.slice(0, HEAD_LENGTH));
  if (head === null) return null;

  const source = head.groups?.source ?? "";
  const hook = HOOK_FILE.exec(source)?.groups?.hook;
  if (hook !== undefined) {
    return isRemovedHook(hook)
      ? null
      : { via: "file", hook, from: originOf(source) };
  }

  const message = text.slice(head[0].length);

  return isRemovedBlock(message) ? null : byMessage(message, outsidePhrases);
};
