import { createHash } from "node:crypto";
import { basename } from "node:path";
import type { ProjectRow } from "../contract.ts";

type ProjectName = Pick<ProjectRow, "key" | "name" | "short" | "colorIndex">;

type StartedSession = {
  session: string;
  /** 세션이 시작한 폴더다. */
  folder: string;
  clone: string | null;
  /** 그 세션의 훅 기록 줄에 적힌 본 클론의 이름이다. 같은 이름이 여러 번 들 수 있다. */
  mainRepos: string[];
  test: boolean;
};

const WORD_BREAKS = /[-_. ]+/;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const HASH_LENGTH = 6;

const compareText = (a: string, b: string) => {
  if (a === b) return 0;

  return a < b ? -1 : 1;
};

const hashOf = (path: string) =>
  createHash("sha256").update(path).digest("hex").slice(0, HASH_LENGTH);

const initialsOf = (name: string) => {
  const [first = "", second] = name.split(WORD_BREAKS).filter(Boolean);
  const letters =
    second === undefined
      ? [...first].slice(0, 2)
      : [first, second].flatMap((word) => [...word].slice(0, 1));

  return letters.join("").toUpperCase();
};

/** 그 이름의 글자를 다 써도 겹치면 처음 약자를 그대로 둔다. */
const shortOf = (name: string, taken: string[]) => {
  const initials = initialsOf(name);
  const [head = ""] = initials;
  const others = [...name]
    .slice(1)
    .filter((letter) => LETTER_OR_DIGIT.test(letter))
    .map((letter) => `${head}${letter.toUpperCase()}`);

  return (
    [initials, ...others].find((short) => !taken.includes(short)) ?? initials
  );
};

export const nameProjects = (clones: string[]): Map<string, ProjectName> => {
  const named = [...new Set(clones)]
    .map((clone) => ({ clone, name: basename(clone) }))
    .sort(
      (a, b) => compareText(a.name, b.name) || compareText(a.clone, b.clone),
    );
  const sameName = Map.groupBy(named, ({ name }) => name);
  const shorts = named.reduce<string[]>(
    (taken, { name }) => [...taken, shortOf(name, taken)],
    [],
  );

  return new Map(
    named.map(({ clone, name }, index) => [
      clone,
      {
        key:
          sameName.get(name)?.length === 1 ? name : `${name}~${hashOf(clone)}`,
        name,
        short: shorts[index] ?? "",
        colorIndex: index,
      },
    ]),
  );
};

const onlyOne = <Item>(items: Item[]): Item | null => {
  const [first, ...rest] = new Set(items);

  return first === undefined || rest.length > 0 ? null : first;
};

/** 시험 세션은 빠진다. 값은 본 클론의 경로이고, 본 클론을 모르면 시작한 폴더다. */
export const placeSessions = (
  sessions: StartedSession[],
): Map<string, string> => {
  const real = sessions.filter(({ test }) => !test);
  const clones = real.flatMap(({ clone }) => clone ?? []);
  const cloneNamed = (mainRepos: string[]) => {
    const name = onlyOne(mainRepos);

    return onlyOne(clones.filter((clone) => basename(clone) === name));
  };

  return new Map(
    real.map(({ session, folder, clone, mainRepos }) => [
      session,
      clone ?? cloneNamed(mainRepos) ?? folder,
    ]),
  );
};
