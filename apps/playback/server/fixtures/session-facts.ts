import type { SessionFacts } from "../src/model/rows.ts";

export const factsOf = (
  sessions: Record<string, { test?: boolean; messages?: [string, string][] }>,
): SessionFacts =>
  new Map(
    Object.entries(sessions).map(([session, { test = false, messages }]) => [
      session,
      { test, messageOf: new Map(messages) },
    ]),
  );
