import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fieldsOf, parseJson, textOf } from "./log-lines.ts";

const USUAL_BRANCHES = ["main", "master"];

export const readBaseBranches = async (clone: string): Promise<string[]> => {
  const text = await readFile(
    join(clone, ".claude", "harness.json"),
    "utf8",
  ).catch(() => "");
  const { git } = fieldsOf(parseJson(text)?.value);
  const name = textOf(fieldsOf(git).baseBranch) ?? "";

  return name === "" ? USUAL_BRANCHES : [name];
};
