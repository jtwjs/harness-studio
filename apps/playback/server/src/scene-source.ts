import { actionSourceOf, actionWordsOf, pieceOf } from "./action-source.ts";
import type { ApiErrorKey, SceneSourceResponse } from "./contract.ts";
import type { Logs } from "./logs.ts";
import { type BlockedResult, gatherBlocks } from "./model/blocks.ts";
import { afterBlock } from "./model/scenes.ts";
import { firstFound } from "./sources/file-memory.ts";
import { findSubagentFiles, readSessionTexts } from "./sources/session-log.ts";

export const readSceneSource = async (
  {
    ruleLog,
    hookLog,
    sessionFiles,
  }: Pick<Logs, "ruleLog" | "hookLog" | "sessionFiles">,
  call: string,
  now: () => Date,
  /** 색인에 든 막힌 결과다. 없으면 거절 줄과 훅 기록으로만 찾는다. */
  blockedResults: BlockedResult[] = [],
): Promise<
  SceneSourceResponse | Extract<ApiErrorKey, "not-found" | "unreadable">
> => {
  const blocks = gatherBlocks({
    denies: ruleLog.denies,
    hookLines: hookLog.lines,
    results: blockedResults,
  });
  const block = blocks.find((own) => own.call === call);
  if (block === undefined) return "not-found";

  const sessionFile =
    block.session === null ? undefined : sessionFiles.get(block.session);
  if (sessionFile === undefined) return "unreadable";

  const texts = await firstFound(
    [sessionFile, ...(await findSubagentFiles(sessionFile))],
    (file) => readSessionTexts(file, call),
  );
  if (texts === null) return "unreadable";

  const { session, actions, speech, said } = texts;
  const after = afterBlock({ call, blocks, session, now: now() });
  const blocked = actions.get(call);
  if (after === null || blocked === undefined) return "unreadable";

  const { next, results } = after;
  const nextAction = "none" in next ? next : actions.get(next.call);
  if (nextAction === undefined) return "unreadable";

  return {
    call,
    blocked: actionSourceOf(blocked),
    said: said === null ? { none: "no-record" } : pieceOf(said),
    next: "none" in nextAction ? nextAction : actionSourceOf(nextAction),
    results,
    ...actionWordsOf(blocked, speech),
  };
};
