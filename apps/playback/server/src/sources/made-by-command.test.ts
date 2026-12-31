import { describe, expect, test } from "bun:test";
import { madeByCommand } from "./made-by-command.ts";

describe("명령이 만들려는 것", () => {
  describe("명령의 자리에 커밋이나 PR의 명령이 온 경우", () => {
    test.each([
      ["git commit -m sample", ["commit"]],
      ["git -C /work/sample commit -m sample", ["commit"]],
      ["git -c user.name=sample commit --amend", ["commit"]],
      ["cd /work/sample && git commit -m sample", ["commit"]],
      ["git add sample.ts; git commit -m sample", ["commit"]],
      ["git add sample.ts\ngit commit -m sample", ["commit"]],
      ["(cd /work/sample && git commit -m sample)", ["commit"]],
      ["SAMPLE=1 git commit -m sample", ["commit"]],
      ["gh pr create --title sample --body sample", ["pr"]],
      ["gh pr merge 7 --squash", ["merge"]],
    ] as const)("%s", (command, made) => {
      expect(madeByCommand(command)).toEqual([...made]);
    });
  });

  describe("한 글에서 커밋을 두 번 하고 PR을 만든 경우", () => {
    test("종류마다 하나만 낸다", () => {
      expect(
        madeByCommand(
          "git commit -m one && git commit -m two && gh pr create --fill",
        ).sort(),
      ).toEqual(["commit", "pr"]);
    });
  });

  describe("따옴표 안이나 여러 줄 입력에 그 명령의 글이 든 경우", () => {
    test.each([
      'echo "git commit -m sample"',
      "echo 'done; git commit -m sample'",
      'grep -rn "a && gh pr create" docs',
      "cat <<'END' > sample.md\ngit commit -m sample\ngh pr create\nEND",
      "cat <<END\ngh pr merge 7\nEND\necho sample",
    ])("%s", (command) => {
      expect(madeByCommand(command)).toEqual([]);
    });
  });

  describe("커밋의 글을 여러 줄 입력으로 준 경우", () => {
    test("글 안의 명령은 보지 않고 커밋만 낸다", () => {
      expect(
        madeByCommand(
          "git commit -F - <<'END'\nsample\n\ngh pr create\nEND\necho sample",
        ),
      ).toEqual(["commit"]);
    });
  });

  describe("이름이 비슷하거나 만들지 않는 명령인 경우", () => {
    test.each([
      "git commit-tree sample",
      "git commit --dry-run",
      "git commit --help",
      "gh pr create --help",
      "gh pr merge 7 --auto --squash",
      "git log --grep commit",
      "echo git commit",
      "git show commit",
      "gh pr view 7",
      "",
    ])("%s", (command) => {
      expect(madeByCommand(command)).toEqual([]);
    });
  });
});
