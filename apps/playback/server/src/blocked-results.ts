import type { Logs } from "./logs.ts";
import type { BlockedResult } from "./model/blocks.ts";
import type { SessionIndex } from "./sources/session-index.ts";
import { sessionOfFile } from "./sources/session-log.ts";

/** 색인에 이미 든 것만 본다. 지운 훅이 막은 결과는 뺀다. */
export const readBlockedResults = (
  { sessionFiles, removedCalls }: Pick<Logs, "sessionFiles" | "removedCalls">,
  index: SessionIndex,
): BlockedResult[] =>
  index.blockedResults().flatMap(({ file, ...result }) => {
    const session = sessionOfFile(file);

    return sessionFiles.has(session) && !removedCalls.has(result.call)
      ? [{ ...result, session }]
      : [];
  });
