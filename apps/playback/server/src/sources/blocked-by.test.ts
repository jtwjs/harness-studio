import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { readBlockedBy } from "./blocked-by.ts";

const PLUGINS = "/home/user/.claude/plugins/cache/sample";

const blockedText = (from: string, message: string) =>
  `PreToolUse:Bash hook error: [${from}]: ${message}`;

describe("막힌 결과의 글에서 막은 훅 가르기", () => {
  context("훅 파일의 경로가 있는 경우", () => {
    it.each([
      [
        `bash "${PLUGINS}/claude-harness/1.0.0/hooks/sample-guard.sh"`,
        "harness",
      ],
      [
        `python3 ${PLUGINS}/other-plugin/2.0.0/hooks/sample-guard.py`,
        "other-plugin",
      ],
      ["/home/user/.claude/hooks/sample-guard.sh", "own"],
    ] as const)("파일의 이름과 어디의 훅인지를 낸다: %s", (from, origin) => {
      expect(readBlockedBy(blockedText(from, "🚫 차단됨: 예시"), [])).toEqual({
        via: "file",
        hook: "sample-guard",
        from: origin,
      });
    });

    it("안내 글에 다른 훅의 이름이나 따로 둔 훅의 토막이 있어도 파일이 먼저다", () => {
      const text = blockedText(
        `bash "${PLUGINS}/claude-harness/1.0.0/hooks/sample-guard.sh"`,
        "[other-guard] 따로 둔 예시 글",
      );

      expect(readBlockedBy(text, ["따로 둔 예시"])).toEqual({
        via: "file",
        hook: "sample-guard",
        from: "harness",
      });
    });
  });

  context("훅의 순번만 있는 경우", () => {
    it("안내 글이 따로 둔 훅의 토막을 품으면 하네스 밖의 훅이다", () => {
      const text = blockedText(
        "command hook 5",
        "[sample-guard] 따로 둔 예시 글",
      );

      expect(readBlockedBy(text, ["없는 토막", "따로 둔 예시"])).toEqual({
        via: "outside",
      });
    });

    it("토막은 긴 안내 글의 뒤쪽에 있어도 찾는다", () => {
      const text = blockedText(
        "command hook 5",
        `${"예시 ".repeat(200)}따로 둔 예시`,
      );

      expect(readBlockedBy(text, ["따로 둔 예시"])).toEqual({ via: "outside" });
    });

    it.each(["[sample-guard] 막음: 예시", "🚫 [sample-guard] 차단됨: 예시"])(
      "글 머리의 이름을 낸다: %s",
      (message) => {
        expect(
          readBlockedBy(blockedText("command hook 3", message), []),
        ).toEqual({ via: "name", hook: "sample-guard" });
      },
    );

    it.each([
      ["🚫 차단됨: 내보낼 글에 개인 식별자가 있다. 예시", "identifier-check"],
      ["🚫 차단됨: git push --no-verify 예시", "block-dangerous-bash"],
      ["차단됨: git reset --hard 예시", "block-dangerous-bash"],
      ["🚫 [reset-hard] 차단됨: 예시", "block-dangerous-bash"],
      ["🚫 [secret-file-read] 차단됨: 예시", "block-dangerous-bash"],
      ["🚫 차단됨: rm -rf 예시", "block-dangerous-bash"],
      ["🚫 차단됨: 머지 명령 꼴이 다르다 예시", "block-dangerous-bash"],
      [
        "🚫 차단됨: [review-status-direct] 리뷰 상태 스크립트는 예시",
        "block-dangerous-bash",
      ],
      ["🚫 차단됨: 본문 파일 경로에 예시", "identifier-check"],
      ["🚫 차단됨: 워크트리 밖에 쓰려 한다 예시", "worktree-guard"],
    ])("이름 없는 하네스 훅의 글이면 그 훅을 낸다: %s", (message, hook) => {
      expect(readBlockedBy(blockedText("command hook 3", message), [])).toEqual(
        {
          via: "text",
          hook,
        },
      );
    });

    it.each([
      "예시로 둔 안내 글이다",
      "예시로 둔 글 가운데의 [sample-guard]와 차단됨: git reset --hard",
      "[이름이 아닌 예시 문장] 안내 글이다",
      "🚫 차단됨: 표에 없는 예시",
    ])("어디에도 안 맞으면 모른다고 내고 글은 담지 않는다: %s", (message) => {
      expect(
        readBlockedBy(blockedText("command hook 5", message), ["따로 둔 예시"]),
      ).toEqual({ via: "unknown" });
    });
  });

  context("훅이 막은 결과가 아닌 경우", () => {
    it.each([
      "",
      "Exit code 1\n예시로 둔 실패다",
      `파일에 적힌 글이다\n${blockedText("command hook 3", "[sample-guard] 막음: 예시")}`,
    ])("값이 없다: %s", (text) => {
      expect(readBlockedBy(text, [])).toBeNull();
    });
  });

  context("지운 훅이 막은 결과인 경우", () => {
    it.each([
      blockedText("command hook 3", "[whole-read] 막음: 예시"),
      blockedText(
        `bash "${PLUGINS}/claude-harness/1.0.0/hooks/whole-read.sh"`,
        "예시",
      ),
    ])("값이 없다: %s", (text) => {
      expect(readBlockedBy(text, [])).toBeNull();
    });
  });
});
