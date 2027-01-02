import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  chmodSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { createProjectList, projectListFileOf } from "./project-list.ts";

const SHOP = "/work/sample-shop";
const NOTES = "/work/sample-notes";

/** 추가한 차례로 앞의 색부터 받은 목록이다. */
const listOf = (...clones: string[]) => ({
  clones,
  colors: new Map(clones.map((clone, index) => [clone, index])),
});

describe("추가한 프로젝트의 목록 파일", () => {
  let root: string;
  let dataDir: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-project-list-"));
    dataDir = join(root, "data");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const add = (...clones: string[]) =>
    createProjectList(dataDir).change({ add: clones, remove: [] });

  const fileText = () => readFileSync(projectListFileOf(dataDir), "utf8");

  const writeList = async (text: string) => {
    await add(SHOP);
    writeFileSync(projectListFileOf(dataDir), text);
  };

  context("파일이 아직 없는 경우", () => {
    it("빈 목록을 낸다", async () => {
      expect(await createProjectList(dataDir).read()).toEqual(listOf());
    });
  });

  context("추가한 뒤 서버를 다시 켠 경우", () => {
    it("추가한 목록을 그대로 낸다", async () => {
      expect(await add(SHOP, NOTES)).toEqual(listOf(SHOP, NOTES));

      expect(await createProjectList(dataDir).read()).toEqual(
        listOf(SHOP, NOTES),
      );
    });
  });

  context("추가한 프로젝트를 뺀 경우", () => {
    it("나머지만 남기고, 둘의 색을 모두 기억한다", async () => {
      await add(SHOP, NOTES);
      const rest = {
        clones: [NOTES],
        colors: new Map([
          [SHOP, 0],
          [NOTES, 1],
        ]),
      };

      const list = createProjectList(dataDir);

      expect(await list.change({ add: [], remove: [SHOP] })).toEqual(rest);
      expect(await createProjectList(dataDir).read()).toEqual(rest);
    });
  });

  context("이미 추가한 프로젝트를 한 번 더 추가한 경우", () => {
    it("성공으로 답하고 하나만 둔다", async () => {
      await add(SHOP);

      expect(await add(SHOP)).toEqual(listOf(SHOP));
      expect(await createProjectList(dataDir).read()).toEqual(listOf(SHOP));
    });
  });

  context("목록에 없는 프로젝트를 뺀 경우", () => {
    it("성공으로 답하고 목록을 그대로 둔다", async () => {
      await add(SHOP);
      const list = createProjectList(dataDir);

      expect(await list.change({ add: [], remove: [NOTES] })).toEqual(
        listOf(SHOP),
      );
      expect(await list.read()).toEqual(listOf(SHOP));
    });
  });

  context("색을 적다가 목록의 모르는 칸을 잃을 수 있는 경우", () => {
    it("프로젝트를 더해도 모르는 칸을 그대로 남긴다", async () => {
      const known = { clone: SHOP, later: ["apps/*"] };
      await writeList(
        JSON.stringify({ version: 1, projects: [known], note: "sample" }),
      );

      await add(NOTES);

      expect(JSON.parse(fileText())).toEqual({
        version: 1,
        projects: [known, { clone: NOTES }],
        colors: { [SHOP]: 0, [NOTES]: 1 },
        note: "sample",
      });
    });
  });

  context("색을 기억하지 않는 옛 목록인 경우", () => {
    it("추가한 차례로 색을 내고, 읽기만 하면 파일을 그대로 둔다", async () => {
      const text = JSON.stringify({
        version: 1,
        projects: [{ clone: NOTES }, { clone: SHOP }],
      });
      await writeList(text);

      expect(await createProjectList(dataDir).read()).toEqual(
        listOf(NOTES, SHOP),
      );
      expect(fileText()).toBe(text);
    });
  });

  context("틀린 색 하나 때문에 추가한 목록을 모두 못 읽을 수 있는 경우", () => {
    it.each([
      ["묶음이 아닌 값", "red"],
      ["모르는 번호", { [SHOP]: 9, [NOTES]: 1 }],
    ])("%s이 들어도 목록을 읽고 색을 다시 준다", async (_name, colors) => {
      await writeList(
        JSON.stringify({
          version: 1,
          projects: [{ clone: SHOP }, { clone: NOTES }],
          colors,
        }),
      );

      expect(await createProjectList(dataDir).read()).toEqual(
        listOf(SHOP, NOTES),
      );
    });
  });

  context("목록 파일이 깨져 있어 덮어쓰면 추가한 목록을 잃는 경우", () => {
    it.each([
      ["JSON이 아닌 글", '{"version":1,"projects":[{"clone"'],
      ["묶음의 꼴이 다른 글", '{"version":1,"projects":["/work/sample-shop"]}'],
      ["모르는 판", '{"version":2,"projects":[]}'],
      ["빈 글", ""],
    ])("%s을 못 읽음으로 답하고 글자를 그대로 둔다", async (_name, text) => {
      await writeList(text);

      expect(await createProjectList(dataDir).read()).toBe(
        "projects-unreadable",
      );
      expect(await add(NOTES)).toBe("projects-unreadable");
      expect(fileText()).toBe(text);
    });
  });

  context("두 변경을 한꺼번에 보내 하나가 사라질 수 있는 경우", () => {
    it("두 변경을 모두 남긴다", async () => {
      const list = createProjectList(dataDir);

      await Promise.all([
        list.change({ add: [SHOP], remove: [] }),
        list.change({ add: [NOTES], remove: [] }),
      ]);

      expect(await list.read()).toEqual(listOf(SHOP, NOTES));
    });

    it("앞의 변경이 실패해도 뒤의 변경을 한다", async () => {
      await writeList("");
      const list = createProjectList(dataDir);

      const failed = list.change({ add: [NOTES], remove: [] });
      const next = failed.then(() => {
        rmSync(projectListFileOf(dataDir));

        return list.change({ add: [NOTES], remove: [] });
      });

      expect(await failed).toBe("projects-unreadable");
      expect(await next).toEqual(listOf(NOTES));
    });
  });

  context("쓰다가 실패해 목록이 반만 남을 수 있는 경우", () => {
    it("쓰지 못했다고 답하고 앞의 목록만 남긴다", async () => {
      await add(SHOP);
      const before = fileText();
      const files = readdirSync(dataDir);
      chmodSync(dataDir, 0o500);

      const answer = await add(NOTES).finally(() => chmodSync(dataDir, 0o700));

      expect(answer).toBe("projects-unsaved");
      expect(fileText()).toBe(before);
      expect(readdirSync(dataDir)).toEqual(files);
    });
  });
});
