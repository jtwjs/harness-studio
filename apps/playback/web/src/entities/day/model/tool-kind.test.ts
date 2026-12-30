import { describe, expect, test } from "vitest";
import { toolKindOf, toolWordOf } from "./tool-kind.ts";

describe("행동에 쓴 도구", () => {
  describe("하는 일을 아는 도구인 경우", () => {
    test("같은 일을 하는 도구를 한 갈래로 묶는다", () => {
      const kindsOf = (tools: string[]) => tools.map(toolKindOf);

      expect(kindsOf(["Edit", "Write", "NotebookEdit"])).toEqual([
        "edit",
        "edit",
        "edit",
      ]);
      expect(kindsOf(["Bash"])).toEqual(["command"]);
      expect(kindsOf(["Read", "Grep", "Glob"])).toEqual([
        "read",
        "read",
        "read",
      ]);
      expect(kindsOf(["Agent", "Task"])).toEqual(["agent", "agent"]);
    });

    test("갈래의 낱말로 부른다", () => {
      expect(["Edit", "Bash", "Grep", "Agent"].map(toolWordOf)).toEqual([
        "고치기",
        "명령",
        "읽기",
        "에이전트",
      ]);
    });
  });

  describe("모르는 도구인 경우", () => {
    test("그 밖으로 묶고 도구의 이름 그대로 부른다", () => {
      expect(toolKindOf("SampleTool")).toBe("other");
      expect(toolWordOf("SampleTool")).toBe("SampleTool");
      expect(toolKindOf("constructor")).toBe("other");
      expect(toolWordOf("constructor")).toBe("constructor");
    });
  });
});
