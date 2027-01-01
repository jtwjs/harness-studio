import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ruleFile, writeRecords } from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import { findRepoRoot, readRuleFiles } from "./rule-files.ts";

describe("레포의 규칙 파일 읽기", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-rule-files-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const writeRepo = (ruleFiles: { name: string; text: string }[]) => {
    const dirs = writeRecords(root, {
      ruleLog: [],
      hookLog: [],
      sessions: [],
      repos: [{ repo: "sample-repo", ruleFiles }],
    });

    return join(dirs.repos, "sample-repo");
  };

  const rulesOf = async (text: string) => {
    const repo = await readRuleFiles(writeRepo([{ name: "sample.md", text }]));

    return repo?.rules.map(({ id, strength }) => [id, strength]);
  };

  const textsOf = async (text: string) => {
    const repo = await readRuleFiles(writeRepo([{ name: "sample.md", text }]));

    return repo?.rules.map((rule) => [rule.id, rule.text]);
  };

  describe("레포 폴더 찾기", () => {
    context("레포 안의 깊은 폴더에서 시작한 경우", () => {
      it("규칙 폴더가 있는 가장 가까운 윗폴더를 낸다", async () => {
        const repo = writeRepo([{ name: "sample.md", text: ruleFile([]) }]);
        const deep = join(repo, "apps", "web");
        mkdirSync(deep, { recursive: true });

        expect(await findRepoRoot(deep, root)).toBe(repo);
        expect(await findRepoRoot(repo, root)).toBe(repo);
      });
    });

    context("시작한 폴더가 지워진 경우", () => {
      it("남아 있는 윗폴더에서 찾는다", async () => {
        const repo = writeRepo([{ name: "sample.md", text: ruleFile([]) }]);

        expect(await findRepoRoot(join(repo, "gone", "deep"), root)).toBe(repo);
      });
    });

    context("규칙 폴더가 홈 폴더에만 있는 경우", () => {
      it("홈 폴더를 레포로 보지 않는다", async () => {
        const home = writeRepo([{ name: "sample.md", text: ruleFile([]) }]);
        const work = join(home, "notes");
        mkdirSync(work);

        expect(await findRepoRoot(work, home)).toBeNull();
        expect(await findRepoRoot(home, home)).toBeNull();
      });
    });
  });

  describe("규칙 줄", () => {
    context("꼭 지킬 규칙과 권함이 섞인 경우", () => {
      it("규칙마다 id와 구분과 파일을 낸다", async () => {
        const repo = writeRepo([
          {
            name: "sample.md",
            text: ruleFile([
              { id: "sample-must", strength: "must" },
              { id: "sample-should-2", strength: "recommended" },
            ]),
          },
        ]);

        expect(await readRuleFiles(repo)).toEqual({
          repo: "sample-repo",
          root: repo,
          rules: [
            {
              id: "sample-must",
              strength: "must",
              file: "sample.md",
              text: "만든 규칙의 글이다",
            },
            {
              id: "sample-should-2",
              strength: "recommended",
              file: "sample.md",
              text: "만든 규칙의 글이다",
            },
          ],
        });
      });
    });

    context("사람이 확인한다는 표시가 붙은 경우", () => {
      it("그 표시로 구분을 바꾸지 않는다", async () => {
        const text = [
          "- **[sample-person]** (사람) 만든 글이다",
          "- **[sample-both]** (권함) (사람) 만든 글이다",
        ].join("\n");

        expect(await rulesOf(text)).toEqual([
          ["sample-person", "must"],
          ["sample-both", "recommended"],
        ]);
      });
    });

    context(
      "규칙 id가 아닌 대괄호와 규칙 줄이 아닌 자리의 글이 섞인 경우",
      () => {
        it("규칙 줄만 읽는다", async () => {
          const text = [
            "- **[셸 · 검증]** 만든 글이다",
            "- **[CI]** 만든 글이다",
            "| 보기 | - **[sample-in-table]** 만든 글이다 |",
            "본문에서 **[sample-in-text]** 를 가리킨다",
            "```md",
            "- **[sample-in-fence]** 만든 글이다",
            "```",
            "- **[sample-real]** 만든 글이다",
          ].join("\n");

          expect(await rulesOf(text)).toEqual([["sample-real", "must"]]);
        });
      },
    );
  });

  describe("파일 머리", () => {
    context("장치가 맡은 규칙이 적힌 경우", () => {
      it("꼭 지킬 규칙으로 넣는다", async () => {
        const text = [
          "---",
          'paths: ["src/**"]',
          "enforced:",
          "  - id: sample-enforced-a",
          "    by: 'eslint `sample/rule`'",
          "    text: '만든 글이다. id: sample-not-an-id'",
          "  - id: sample-enforced-b",
          "    by: 'eslint `sample/other`'",
          "    text: '만든 글이다'",
          "---",
          "- **[sample-body]** 만든 글이다",
        ].join("\n");

        expect(await rulesOf(text)).toEqual([
          ["sample-enforced-a", "must"],
          ["sample-enforced-b", "must"],
          ["sample-body", "must"],
        ]);
      });
    });

    context("지운 id가 적힌 경우", () => {
      it("다른 파일에 남아 있어도 넣지 않는다", async () => {
        const repo = writeRepo([
          {
            name: "a.md",
            text: ruleFile([
              { id: "sample-gone", strength: "must" },
              { id: "sample-kept", strength: "must" },
            ]),
          },
          {
            name: "b.md",
            text: '---\nretired: ["sample-gone", "sample-older"]\n---\n# 만든 규칙\n',
          },
        ]);
        const repoRules = await readRuleFiles(repo);

        expect(repoRules?.rules.map(({ id }) => id)).toEqual(["sample-kept"]);
      });
    });
  });

  describe("규칙의 글", () => {
    context("본문의 규칙 줄에 표시가 붙은 경우", () => {
      it("id와 바로 뒤의 표시를 뺀 그 줄의 글을 낸다", async () => {
        const text = [
          "- **[sample-plain]** 표는 한 곳에서 센다. 안 그러면 수가 어긋난다  ",
          "- **[sample-should]** (권함) 이름에 **뜻**을 담는다",
          "- **[sample-person]** (사람) 눈으로 본다 (사람)",
          "- **[sample-both]** (권함) (사람) 둘 다 붙었다",
        ].join("\n");

        expect(await textsOf(text)).toEqual([
          ["sample-plain", "표는 한 곳에서 센다. 안 그러면 수가 어긋난다"],
          ["sample-should", "이름에 **뜻**을 담는다"],
          ["sample-person", "눈으로 본다 (사람)"],
          ["sample-both", "둘 다 붙었다"],
        ]);
      });
    });

    context("본문의 글이 들여 쓴 줄로 이어진 경우", () => {
      it("이어진 줄까지 내고 다음 문단은 넣지 않는다", async () => {
        const text = [
          "- **[sample-list]** 아래 둘 중 하나면 쓴다  ",
          "  1. 경계를 넘는다",
          "  2. 밖에서 부른다",
          "- **[sample-next]** 한 줄이다",
          "",
          "규칙이 아닌 문단이다",
        ].join("\n");

        expect(await textsOf(text)).toEqual([
          [
            "sample-list",
            "아래 둘 중 하나면 쓴다\n  1. 경계를 넘는다\n  2. 밖에서 부른다",
          ],
          ["sample-next", "한 줄이다"],
        ]);
      });
    });

    context(
      "글이 있는 머리의 규칙, 글이 없는 머리의 규칙, 본문의 규칙이 섞인 경우",
      () => {
        it("있는 글은 저마다 내고 없는 글은 모른다고 낸다", async () => {
          const text = [
            "---",
            "enforced:",
            "  - id: sample-quoted",
            "    by: 'eslint `sample/rule`'",
            "    text: '머리의 글이다. id: sample-not-an-id'",
            "  - id: sample-no-text",
            "    by: 'eslint `sample/other`'",
            "  - id: sample-bare",
            "    text: 따옴표가 없는 글이다",
            "---",
            "- **[sample-body]** 본문의 글이다",
          ].join("\n");

          expect(await textsOf(text)).toEqual([
            ["sample-quoted", "머리의 글이다. id: sample-not-an-id"],
            ["sample-no-text", null],
            ["sample-bare", "따옴표가 없는 글이다"],
            ["sample-body", "본문의 글이다"],
          ]);
        });
      },
    );

    context("파일 머리의 글이 여러 줄인 경우", () => {
      it("일부만 내지 않고 모른다고 낸다", async () => {
        const text = [
          "---",
          "enforced:",
          "  - id: sample-folded",
          "    text: >",
          "      첫 줄이다",
          "      둘째 줄이다",
          "  - id: sample-wrapped",
          "    text: 첫 줄이다",
          "      둘째 줄이다",
          "---",
        ].join("\n");

        expect(await textsOf(text)).toEqual([
          ["sample-folded", null],
          ["sample-wrapped", null],
        ]);
      });
    });

    context("파일 머리의 글이 겹친 따옴표를 품은 경우", () => {
      it("따옴표를 하나로 낸다", async () => {
        const text = [
          "---",
          "enforced:",
          "  - id: sample-doubled",
          "    text: '이름을 ''뜻''으로 짓는다'",
          "---",
        ].join("\n");

        expect(await textsOf(text)).toEqual([
          ["sample-doubled", "이름을 '뜻'으로 짓는다"],
        ]);
      });
    });
  });

  describe("파일", () => {
    context(
      "두 파일에 같은 id가 있고 아래 폴더와 다른 꼴의 파일이 섞인 경우",
      () => {
        it("이름 차례로 먼저 읽은 파일의 것 하나만 넣는다", async () => {
          const rules = ruleFile([{ id: "sample-same", strength: "must" }]);
          const repo = writeRepo([
            {
              name: "b.md",
              text: ruleFile([{ id: "sample-same", strength: "recommended" }]),
            },
            { name: "a.md", text: rules },
            {
              name: "deeper/c.md",
              text: ruleFile([{ id: "sample-deep", strength: "must" }]),
            },
            {
              name: "notes.txt",
              text: ruleFile([{ id: "sample-text", strength: "must" }]),
            },
          ]);
          const repoRules = await readRuleFiles(repo);

          expect(repoRules?.rules).toEqual([
            {
              id: "sample-same",
              strength: "must",
              file: "a.md",
              text: "만든 규칙의 글이다",
            },
          ]);
        });
      },
    );

    context("규칙 파일 하나를 읽을 권한이 없는 경우", () => {
      it("일부만 내지 않고 못 읽었다고 낸다", async () => {
        const text = ruleFile([{ id: "sample-must", strength: "must" }]);
        const repo = writeRepo([
          { name: "a.md", text },
          { name: "b.md", text },
        ]);
        const locked = join(repo, ".claude", "rules", "b.md");
        chmodSync(locked, 0o000);

        const repoRules = await readRuleFiles(repo);
        chmodSync(locked, 0o600);

        expect(repoRules).toBeNull();
      });
    });

    context("레포 폴더가 지워진 경우", () => {
      it("못 읽었다고 낸다", async () => {
        expect(await readRuleFiles(join(root, "gone"))).toBeNull();
      });
    });

    context("규칙 폴더가 비어 있는 경우", () => {
      it("규칙이 없는 레포로 낸다", async () => {
        const repo = join(root, "empty-repo");
        mkdirSync(join(repo, ".claude", "rules"), { recursive: true });
        writeFileSync(join(repo, "README.md"), "sample\n");

        expect(await readRuleFiles(repo)).toEqual({
          repo: "empty-repo",
          root: repo,
          rules: [],
        });
      });
    });
  });
});
