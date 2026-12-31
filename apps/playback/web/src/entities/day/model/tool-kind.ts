import { TOOL_WORDS } from "../config/day-words.ts";

type KnownToolKind = keyof typeof TOOL_WORDS;
export type ToolKind = KnownToolKind | "other";

const KNOWN_TOOLS: ReadonlyMap<string, KnownToolKind> = new Map([
  ["Edit", "edit"],
  ["Write", "edit"],
  ["NotebookEdit", "edit"],
  ["Bash", "command"],
  ["Read", "read"],
  ["Grep", "read"],
  ["Glob", "read"],
  ["Agent", "agent"],
  ["Task", "agent"],
]);

export const toolKindOf = (tool: string): ToolKind =>
  KNOWN_TOOLS.get(tool) ?? "other";

export const toolWordOf = (tool: string): string => {
  const kind = toolKindOf(tool);

  return kind === "other" ? tool : TOOL_WORDS[kind];
};
