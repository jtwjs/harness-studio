import { createHash } from "node:crypto";
import { basename, dirname } from "node:path";
import type { ProjectRow } from "../contract.ts";

export type ProjectName = Pick<
  ProjectRow,
  "key" | "name" | "short" | "colorIndex"
>;

type StartedSession = {
  session: string;
  /** 세션이 시작한 폴더다. */
  folder: string;
  folderExists: boolean;
  clone: string | null;
  /** 그 세션의 훅 기록 줄에 적힌 본 클론의 이름이다. 같은 이름이 여러 번 들 수 있다. */
  mainRepos: string[];
  test: boolean;
};

/** `project`는 본 클론의 경로이고, 남아 있는 폴더에 본 클론이 없으면 그 폴더다. */
type SessionPlace = {
  project: string;
  /** 지워진 폴더의 이름으로 짐작했다. */
  guessed: boolean;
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

const inNameOrder = (clones: Iterable<string>) =>
  [...clones]
    .map((clone) => ({ clone, name: basename(clone) }))
    .sort(
      (a, b) => compareText(a.name, b.name) || compareText(a.clone, b.clone),
    );

/** `withoutRecords`의 이름은 `clones`의 이름을 바꾸지 않고 비켜 간다. */
export const nameProjects = (
  clones: string[],
  withoutRecords: string[] = [],
): Map<string, ProjectName> => {
  const recorded = inNameOrder(new Set(clones));
  const named = [
    ...recorded,
    ...inNameOrder(new Set(withoutRecords).difference(new Set(clones))),
  ];
  const recordedNames = Map.groupBy(recorded, ({ name }) => name);
  const allNames = Map.groupBy(named, ({ name }) => name);
  const shorts = named.reduce<string[]>(
    (taken, { name }) => [...taken, shortOf(name, taken)],
    [],
  );

  return new Map(
    named.map(({ clone, name }, index) => {
      const rivals = (index < recorded.length ? recordedNames : allNames).get(
        name,
      );

      return [
        clone,
        {
          key: rivals?.length === 1 ? name : `${name}~${hashOf(clone)}`,
          name,
          short: shorts[index] ?? "",
          colorIndex: index,
        },
      ];
    }),
  );
};

const onlyOne = <Item>(items: Item[]): Item | null => {
  const [first, ...rest] = new Set(items);

  return first === undefined || rest.length > 0 ? null : first;
};

/** 끝의 이름부터이고, 홈 폴더와 그 윗폴더의 이름은 들지 않는다. */
const namesUpTo = (home: string, folder: string): string[] => {
  const parent = dirname(folder);
  if (parent === folder || `${home}/`.startsWith(`${folder}/`)) return [];

  return [basename(folder), ...namesUpTo(home, parent)];
};

/** 맞는 이름이 처음 나온 곳에서 멈춘다. 그 이름의 본 클론이 둘이면 더 올라가지 않고 `null`이다. */
const guessClone = (folderNames: string[], clones: string[]) => {
  const cloneNames = [...new Set(clones.map((clone) => basename(clone)))].sort(
    (a, b) => b.length - a.length,
  );
  const [name] = folderNames.flatMap(
    (folderName) =>
      cloneNames.find(
        (cloneName) =>
          folderName === cloneName || folderName.startsWith(`${cloneName}-`),
      ) ?? [],
  );

  return onlyOne(clones.filter((clone) => basename(clone) === name));
};

/** 시험 세션은 빠진다. 어느 프로젝트인지 찾지 못한 세션의 값은 `null`이다. */
export const placeSessions = (
  sessions: StartedSession[],
  home: string,
): Map<string, SessionPlace | null> => {
  const real = sessions.filter(({ test }) => !test);
  const clones = [...new Set(real.flatMap(({ clone }) => clone ?? []))];
  const cloneNamed = (mainRepos: string[]) => {
    const name = onlyOne(mainRepos);

    return onlyOne(clones.filter((clone) => basename(clone) === name));
  };
  const placeOf = ({
    folder,
    folderExists,
    clone,
    mainRepos,
  }: StartedSession): SessionPlace | null => {
    const found =
      clone ?? cloneNamed(mainRepos) ?? (folderExists ? folder : null);
    if (found !== null) return { project: found, guessed: false };
    const guessed = guessClone(namesUpTo(home, folder), clones);

    return guessed === null ? null : { project: guessed, guessed: true };
  };

  return new Map(real.map((session) => [session.session, placeOf(session)]));
};
