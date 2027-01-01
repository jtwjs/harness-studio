import type { BlockedBy } from "../sources/blocked-by.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";

/** 세션 기록에서 훅이 막은 결과다. */
export type BlockedResult = {
  session: string;
  call: string;
  atMs: number;
  blockedBy: BlockedBy;
};
export type BlockSources = {
  denies: Deny[];
  hookLines: HookLine[];
  /** 이어 연 세션이 베낀 것은 부른 번호가 같고, 앞의 것만 센다. */
  results: BlockedResult[];
};

/** 행동 하나를 막은 훅마다 하나다. `hook-outside`는 행동 하나에 많아야 하나다. */
export type HookBlockRecord = {
  kind: "hook" | "hook-outside" | "hook-unknown";
  /** `hook`이 아니면 빈 글자다. */
  hook: string;
  call: string | null;
  session: string | null;
  atMs: number;
  deny: Deny | null;
  /** 안내 글로 훅을 갈랐다. */
  guessed: boolean;
};
type NamedHook = Pick<HookBlockRecord, "kind" | "hook" | "guessed">;
type LinkedDeny = { deny: Deny; call: string | null };
type CalledLine = HookLine & { call: string };

const LINK_WITHIN_MS = 3000;
const UNKNOWN_HOOK = "";
const OUTSIDE: NamedHook = { kind: "hook-outside", hook: "", guessed: false };
const UNKNOWN: NamedHook = { kind: "hook-unknown", hook: "", guessed: false };

const hookNamed = (hook: string, guessed = false): NamedHook => ({
  kind: "hook",
  hook,
  guessed,
});

export const isFromPlugin = (deny: Deny) => deny.origin !== "project";

const nameBeforeSlash = (rule: string) =>
  rule.includes("/") ? rule.slice(0, rule.indexOf("/")) : "";

const hookNamesIn = ({
  denies,
  hookLines,
}: Omit<BlockSources, "results">): Set<string> =>
  new Set([
    ...hookLines.map(({ hook }) => hook),
    ...denies
      .filter(isFromPlugin)
      .flatMap(({ hook, rule }) => [hook ?? "", nameBeforeSlash(rule)]),
  ]);

/** 훅을 모르면 빈 글자를, 플러그인의 것이 아닌 훅의 줄이면 `null`을 내는 함수를 만든다. */
export const createHookOf = (
  sources: Omit<BlockSources, "results">,
): ((deny: Deny) => string | null) => {
  const names = hookNamesIn(sources);

  return (deny) => {
    if (!isFromPlugin(deny)) return null;
    if (deny.hook) return deny.hook;

    const named = nameBeforeSlash(deny.rule);
    if (named !== "") return named;

    return names.has(deny.rule) ? deny.rule : UNKNOWN_HOOK;
  };
};

/** 같은 훅이 막았으면 같은 글자다. 훅도 규칙 값도 모르면 행동마다 다르다. */
export const hookKeyOf = ({
  kind,
  hook,
  call,
  deny,
}: Pick<HookBlockRecord, "kind" | "hook" | "call" | "deny">): string => {
  switch (kind) {
    case "hook":
      return JSON.stringify([kind, hook]);
    case "hook-outside":
      return JSON.stringify([kind]);
    case "hook-unknown":
      return JSON.stringify(
        deny === null ? [kind, null, call] : [kind, deny.rule],
      );
  }
};

/** 부른 번호가 없는 거절 줄에 짝이 되는 결과의 부른 번호를 준다. */
const linkDenies = (denies: Deny[], results: BlockedResult[]): LinkedDeny[] => {
  const denied = new Set(denies.map(({ call }) => call));
  const freeResults = Map.groupBy(
    results.filter(({ call }) => !denied.has(call)),
    ({ session }) => session,
  );
  const pairs = denies
    .filter(({ call }) => call === null)
    .flatMap((deny) =>
      (freeResults.get(deny.session ?? "") ?? []).map(({ call, atMs }) => ({
        deny,
        call,
        lateMs: atMs - deny.atMs,
      })),
    )
    .filter(({ lateMs }) => Math.abs(lateMs) <= LINK_WITHIN_MS)
    .sort(
      (a, b) =>
        Math.abs(a.lateMs) - Math.abs(b.lateMs) ||
        b.lateMs - a.lateMs ||
        a.deny.atMs - b.deny.atMs,
    );

  const callOf = new Map<Deny, string>();
  const used = new Set<string>();
  for (const { deny, call } of pairs) {
    if (callOf.has(deny) || used.has(call)) continue;
    callOf.set(deny, call);
    used.add(call);
  }

  return denies.map((deny) => ({
    deny,
    call: deny.call ?? callOf.get(deny) ?? null,
  }));
};

/** 막힌 결과와 이은 거절 줄이 그 부른 번호를 갖는다. */
export const withLinkedCalls = (
  denies: Deny[],
  results: BlockedResult[],
): Deny[] =>
  linkDenies(denies, results).map(({ deny, call }) => ({ ...deny, call }));

/** 하네스가 아닌 플러그인의 훅이면 `null`이다. */
const nameByResult = (
  blockedBy: BlockedBy,
  names: Set<string>,
): NamedHook | null => {
  switch (blockedBy.via) {
    case "file":
      if (blockedBy.from === "other-plugin") return null;

      return blockedBy.from === "own" ? OUTSIDE : hookNamed(blockedBy.hook);
    case "name":
      return names.has(blockedBy.hook) ? hookNamed(blockedBy.hook) : UNKNOWN;
    case "text":
      return hookNamed(blockedBy.hook, true);
    case "outside":
      return OUTSIDE;
    case "unknown":
      return UNKNOWN;
  }
};

/** 부른 번호가 없는 막음은 어느 행동의 것인지 몰라 세지 못한다. */
export const isBlockedCall = (line: HookLine): line is CalledLine =>
  line.outcome === "blocked" && !line.test && line.call !== null;

const onePerHook = (blocks: HookBlockRecord[]): HookBlockRecord[] => {
  const seen = new Set<string>();

  return blocks.filter((block) => {
    if (block.call === null) return true;
    const key = JSON.stringify([block.call, hookKeyOf(block)]);
    const isFirst = !seen.has(key);
    seen.add(key);

    return isFirst;
  });
};

/** 거절 줄 · 훅 기록의 막음 · 막힌 결과를 부른 번호로 이어, 같은 막힘을 한 번만 낸다. */
export const gatherBlocks = ({
  denies,
  hookLines,
  results,
}: BlockSources): HookBlockRecord[] => {
  const names = hookNamesIn({ denies, hookLines });
  const hookOf = createHookOf({ denies, hookLines });
  const linked = linkDenies(denies, results);
  const deniedCalls = new Set(linked.flatMap(({ call }) => call ?? []));
  const unnamedCalls = new Set(
    linked.flatMap(({ deny, call }) =>
      hookOf(deny) === UNKNOWN_HOOK ? (call ?? []) : [],
    ),
  );
  const linesOf = Map.groupBy(
    hookLines.filter(isBlockedCall),
    ({ call }) => call,
  );
  const resultOf = new Map(
    results.toReversed().map((result) => [result.call, result]),
  );

  const nameDeny = ({ deny, call }: LinkedDeny): NamedHook => {
    const hook = hookOf(deny);
    if (hook === null) return OUTSIDE;
    if (hook !== UNKNOWN_HOOK) return hookNamed(hook);

    const [line, ...others] = linesOf.get(call ?? "") ?? [];
    if (line !== undefined && others.length === 0) return hookNamed(line.hook);

    const result = resultOf.get(call ?? "");

    return (result && nameByResult(result.blockedBy, names)) ?? UNKNOWN;
  };

  const fromDenies = linked.map(({ deny, call }) => ({
    ...nameDeny({ deny, call }),
    call,
    session: deny.session,
    atMs: deny.atMs,
    deny,
  }));
  const fromLines = [...linesOf.values()]
    .flat()
    .filter(({ call }) => !unnamedCalls.has(call))
    .map(({ hook, call, session, atMs }) => ({
      ...hookNamed(hook),
      call,
      session,
      atMs,
      deny: null,
    }));
  const fromResults = [...resultOf.values()].flatMap(
    ({ call, session, atMs, blockedBy }) => {
      const named = nameByResult(blockedBy, names);
      const isRecorded = deniedCalls.has(call) || linesOf.has(call);
      if (named === null || (isRecorded && named.kind !== "hook-outside")) {
        return [];
      }

      return [{ ...named, call, session, atMs, deny: null }];
    },
  );

  return onePerHook([...fromDenies, ...fromLines, ...fromResults]);
};
