import { readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isInside, isMissing } from "../config.ts";
import type { Strength } from "../contract.ts";

export type RepoRules = {
  repo: string;
  root: string;
  rules: {
    id: string;
    strength: Strength;
    file: string;
    /** 파일에 글이 없거나, 머리의 글이 여러 줄이면 `null`이다. */
    text: string | null;
  }[];
};

type RuleEntry = Pick<RepoRules["rules"][number], "id" | "strength" | "text">;

const RULES_DIR = join(".claude", "rules");

const FRONT_MATTER = /^---\n([\s\S]*?)^---$/m;
/** 닫히지 않은 울타리는 파일 끝까지다. */
const CODE_FENCES =
  /^[ \t]*(`{3,})[^`\n]*\n(?:[\s\S]*?^[ \t]*\1`*[ \t]*$|[\s\S]*)/gm;
const RULE_LINES =
  /^- \*\*\[([a-z0-9-]+)\]\*\*[ \t]*(\(권함\))?(?:[ \t]*\((?:권함|사람)\))*(.*(?:\n[ \t]+\S.*)*)$/gm;
const ENFORCED_ITEM_STARTS = /^(?=[ \t]*-[ \t])/m;
const ENFORCED_ID =
  /^[ \t]*(?:-[ \t]+)?id:[ \t]*["']?([a-z0-9-]+)["']?[ \t]*$/m;
/** 다음 줄로 이어지는 글에는 맞지 않는다. */
const ENFORCED_TEXT =
  /^[ \t]*(?:-[ \t]+)?text:[ \t]*(?![>|])(\S.*)$(?!\n[ \t]+(?![\w-]+:)\S)/m;
const LIST_ITEMS = /(?:^[ \t]*-[ \t]+|[[,]\s*)["']?([a-z0-9-]+)["']?/gm;

const splitFrontMatter = (text: string) => {
  const match = text.startsWith("---\n") ? FRONT_MATTER.exec(text) : null;
  if (match === null) return { head: "", body: text };

  return { head: match[1] ?? "", body: text.slice(match[0].length) };
};

/** 머리에서 그 칸의 이름 뒤부터 다음 칸 앞까지의 글이다. */
const headField = (head: string, name: string) =>
  head
    .split(/^(?=[A-Za-z_][\w-]*:)/m)
    .find((field) => field.startsWith(`${name}:`))
    ?.slice(name.length + 1) ?? "";

const idsIn = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].flatMap(([, id]) => id ?? []);

const unquote = (value: string) => {
  const [, quote, inner = ""] = /^(['"])(.*)\1$/.exec(value) ?? [];
  if (quote === undefined) return value;

  return quote === "'" ? inner.replaceAll("''", "'") : inner;
};

const enforcedRules = (head: string): RuleEntry[] =>
  headField(head, "enforced")
    .split(ENFORCED_ITEM_STARTS)
    .flatMap((item) => {
      const id = ENFORCED_ID.exec(item)?.[1];
      const text = ENFORCED_TEXT.exec(item)?.[1] ?? "";

      return id === undefined
        ? []
        : { id, strength: "must", text: unquote(text.trim()) || null };
    });

const retiredIds = (head: string) =>
  idsIn(headField(head, "retired"), LIST_ITEMS);

const trimLineEnds = (text: string) => text.replace(/[ \t]+$/gm, "");

const bodyRules = (body: string): RuleEntry[] =>
  [...body.replace(CODE_FENCES, "").matchAll(RULE_LINES)].flatMap(
    ([, id, recommended, text]) =>
      id === undefined
        ? []
        : {
            id,
            strength: recommended ? "recommended" : "must",
            text: trimLineEnds(text ?? "").trim() || null,
          },
  );

const parseRuleFile = (text: string) => {
  const { head, body } = splitFrontMatter(text.replaceAll("\r\n", "\n"));

  return {
    rules: [...enforcedRules(head), ...bodyRules(body)],
    retired: retiredIds(head),
  };
};

const isDirectory = (path: string) =>
  stat(path).then(
    (stats) => stats.isDirectory(),
    () => false,
  );

export const findRepoRoot = async (
  startFolder: string,
  home: string,
): Promise<string | null> => {
  const isHomeOrAbove = isInside(home, startFolder);
  if (isHomeOrAbove) return null;
  if (await isDirectory(join(startFolder, RULES_DIR))) return startFolder;

  const parent = dirname(startFolder);

  return parent === startFolder ? null : findRepoRoot(parent, home);
};

const readFiles = async (dir: string) => {
  const names = (await readdir(dir))
    .filter((name) => name.endsWith(".md"))
    .sort();

  return Promise.all(
    names.map(async (name) => ({
      name,
      text: await readFile(join(dir, name), "utf8"),
    })),
  );
};

export const readRuleFiles = async (
  repoRoot: string,
): Promise<RepoRules | null> => {
  const files = await readFiles(join(repoRoot, RULES_DIR)).catch(() => null);
  if (files === null) return null;

  const parsed = files.map(({ name, text }) => ({
    name,
    ...parseRuleFile(text),
  }));
  const retired = new Set(parsed.flatMap((file) => file.retired));
  const listed = parsed
    .flatMap(({ name, rules }) =>
      rules.map((rule) => ({ ...rule, file: name })),
    )
    .filter(({ id }) => !retired.has(id));

  return {
    repo: basename(repoRoot),
    root: repoRoot,
    rules: [...Map.groupBy(listed, ({ id }) => id).values()].flatMap(
      ([first]) => first ?? [],
    ),
  };
};

const isRuleFolderMissing = (repoRoot: string) =>
  stat(join(repoRoot, RULES_DIR)).then(() => false, isMissing);

/** 규칙 폴더가 없으면 빈 목록이고, 있는데 못 읽었으면 `null`이다. */
export const readRuleIds = async (
  repoRoot: string,
): Promise<string[] | null> => {
  const repoRules = await readRuleFiles(repoRoot);
  if (repoRules !== null) return repoRules.rules.map(({ id }) => id);

  return (await isRuleFolderMissing(repoRoot)) ? [] : null;
};
