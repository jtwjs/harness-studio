import { actionSourceOf, pieceOf } from "./action-source.ts";
import type { ApiErrorKey, SceneSourceResponse } from "./contract.ts";
import { createHookOf } from "./model/hook-rows.ts";
import { afterBlock, groupByCall } from "./model/scenes.ts";
import { firstFound } from "./sources/file-memory.ts";
import type { HookLog } from "./sources/hook-log.ts";
import type { RuleLog } from "./sources/rule-log.ts";
import { findSubagentFiles, readSessionTexts } from "./sources/session-log.ts";

type Logs = {
  ruleLog: RuleLog;
  hookLog: HookLog;
  sessionFiles: Map<string, string>;
};

export const readSceneSource = async (
  { ruleLog, hookLog, sessionFiles }: Logs,
  call: string,
  now: () => Date,
): Promise<
  SceneSourceResponse | Extract<ApiErrorKey, "not-found" | "unreadable">
> => {
  const denyOfCall = groupByCall(ruleLog.denies);
  const denies = denyOfCall.get(call) ?? [];
  const [deny] = denies;
  if (deny === undefined) return "not-found";

  const sessionFile =
    deny.session === null ? undefined : sessionFiles.get(deny.session);
  if (sessionFile === undefined) return "unreadable";

  const texts = await firstFound(
    [sessionFile, ...(await findSubagentFiles(sessionFile))],
    (file) => readSessionTexts(file, call),
  );
  if (texts === null) return "unreadable";

  const { session, actions, said } = texts;
  const after = afterBlock({
    call,
    denies,
    session,
    rowOf: createHookOf({ denies: ruleLog.denies, hookLines: hookLog.lines }),
    denyOfCall,
    now: now(),
  });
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
  };
};
