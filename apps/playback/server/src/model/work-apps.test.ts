import { describe, expect, it } from "bun:test";
import type { ChangedFiles } from "../sources/changed-files.ts";
import { context } from "../test/bdd.ts";
import {
  COMMON_APP,
  createAppOf,
  placeWorksInApps,
  type WorkApps,
} from "./work-apps.ts";

const WORK = "b:feature/sample";

describe("파일의 앱", () => {
  it.each([
    ["apps/store/src/main.ts", "apps/store"],
    ["apps/store/package.json", "apps/store"],
    ["apps/README.md", null],
    ["apps/.cache/file.ts", null],
    ["packages/core/apps/store/main.ts", null],
    ["appstore/main.ts", null],
    ["README.md", null],
  ])("`apps/*`에서 %s → %p", (file, app) => {
    expect(createAppOf(["apps/*"])(file)).toBe(app);
  });

  it.each([
    ["frontend/src/main.ts", "frontend"],
    ["frontend-old/main.ts", null],
    ["frontend", null],
  ])("`frontend`에서 %s → %p", (file, app) => {
    expect(createAppOf(["frontend"])(file)).toBe(app);
  });

  context("두 꼴에 다 맞는 파일인 경우", () => {
    it("꼴의 차례와 상관없이 긴 폴더를 낸다", () => {
      for (const patterns of [
        ["apps", "apps/*"],
        ["apps/*", "apps"],
      ]) {
        const appOf = createAppOf(patterns);

        expect(appOf("apps/store/main.ts")).toBe("apps/store");
        expect(appOf("apps/README.md")).toBe("apps");
      }
    });
  });

  context("앱 폴더가 없는 경우", () => {
    it("모든 파일이 앱 밖이다", () => {
      expect(createAppOf([])("apps/store/main.ts")).toBeNull();
    });
  });
});

describe("작업의 앱", () => {
  type Sources = {
    merged?: [string, string[]][];
    branches?: [string, string[]][];
    uncommitted?: [string, string[]][];
    madePrs?: { pr: string; work: string | null }[];
  };
  const changedOf = ({
    merged,
    branches,
    uncommitted,
  }: Sources): ChangedFiles => ({
    merged: new Map(merged),
    branches: new Map(branches),
    uncommitted: new Map(uncommitted),
  });
  const appsOf = (sources: Sources, work = WORK) =>
    placeWorksInApps({
      changed: changedOf(sources),
      patterns: ["apps/*"],
      madePrs: sources.madePrs ?? [],
      workOfBranch: (branch) => (branch === "main" ? null : `b:${branch}`),
    })(work);
  const committed = (folder: string) => ({ folder, isUncommitted: false });
  const common = { apps: [], isUnknown: false };
  const byFolder = (apps: WorkApps["apps"]) =>
    apps.toSorted((a, b) => a.folder.localeCompare(b.folder));

  it("「공통」은 폴더의 이름이 될 수 없는 글자다", () => {
    expect(COMMON_APP).toBe("/");
  });

  context("바뀐 파일이 한 앱 안이거나 한 앱과 앱 밖인 경우", () => {
    it("그 앱이다", () => {
      for (const files of [
        ["apps/store/a.ts"],
        ["apps/store/a.ts", "apps/store/b.ts", "README.md"],
      ]) {
        expect(appsOf({ branches: [["feature/sample", files]] })).toEqual({
          apps: [committed("apps/store")],
          isUnknown: false,
        });
      }
    });
  });

  context("바뀐 파일이 앱 밖뿐인 경우", () => {
    it("앱이 없고, 모르는 것도 아니다", () => {
      expect(appsOf({ branches: [["feature/sample", ["README.md"]]] })).toEqual(
        common,
      );
    });
  });

  context("두 앱의 파일을 바꾼 경우", () => {
    it("바꾼 앱마다 낸다", () => {
      const { apps } = appsOf({
        branches: [["feature/sample", ["apps/store/a.ts", "apps/admin/a.ts"]]],
      });

      expect(byFolder(apps)).toEqual([
        committed("apps/admin"),
        committed("apps/store"),
      ]);
    });
  });

  context("PR 여럿과 브랜치 여럿과 워크트리에 흩어진 경우", () => {
    it("세 곳의 파일을 모두 더하고, 다른 작업의 것은 넣지 않는다", () => {
      const placed = placeWorksInApps({
        changed: changedOf({
          merged: [
            ["sample/repo#1", ["apps/one/a.ts"]],
            ["sample/repo#2", ["apps/two/a.ts"]],
            ["sample/repo#3", ["apps/other/a.ts"]],
          ],
          branches: [
            ["feature/left", ["apps/three/a.ts"]],
            ["feature/right", ["apps/four/a.ts"]],
            ["feature/other", ["apps/other/b.ts"]],
          ],
          uncommitted: [["feature/left", ["apps/five/a.ts"]]],
        }),
        patterns: ["apps/*"],
        madePrs: [
          { pr: "sample/repo#1", work: "t:sample" },
          { pr: "sample/repo#2", work: "t:sample" },
          { pr: "sample/repo#3", work: "t:other" },
          { pr: "sample/repo#9", work: "t:sample" },
          { pr: "sample/repo#3", work: null },
        ],
        workOfBranch: (branch) =>
          branch === "feature/other" ? "t:other" : "t:sample",
      });

      expect(
        placed("t:sample")
          .apps.map(({ folder }) => folder)
          .toSorted(),
      ).toEqual([
        "apps/five",
        "apps/four",
        "apps/one",
        "apps/three",
        "apps/two",
      ]);
      expect(placed("t:other").apps).toEqual([committed("apps/other")]);
    });
  });

  context("커밋하지 않은 파일이 있는 경우", () => {
    it("커밋한 파일이 없는 앱만 커밋 전이다", () => {
      const { apps } = appsOf({
        branches: [["feature/sample", ["apps/store/a.ts"]]],
        uncommitted: [
          ["feature/sample", ["apps/store/b.ts", "apps/admin/a.ts"]],
        ],
      });

      expect(byFolder(apps)).toEqual([
        { folder: "apps/admin", isUncommitted: true },
        committed("apps/store"),
      ]);
    });

    it("앱 밖의 파일뿐이면 앱이 없고, 모르는 것도 아니다", () => {
      expect(
        appsOf({
          branches: [["feature/sample", []]],
          uncommitted: [["feature/sample", ["README.md"]]],
        }),
      ).toEqual(common);
    });
  });

  context("브랜치가 남았는데 바뀐 파일이 하나도 없는 경우", () => {
    it("앱을 아직 모른다", () => {
      expect(
        appsOf({
          branches: [["feature/sample", []]],
          uncommitted: [["feature/sample", []]],
        }),
      ).toEqual({ apps: [], isUnknown: true });
    });
  });

  context("PR도 브랜치도 찾지 못한 경우", () => {
    it("앱이 없고, 아직 모르는 것도 아니다", () => {
      expect(appsOf({})).toEqual(common);
      expect(
        appsOf({ madePrs: [{ pr: "sample/repo#9", work: WORK }] }),
      ).toEqual(common);
    });
  });

  context("다른 레포에 만든 PR의 번호가 이 레포의 것과 같은 경우", () => {
    it("이 레포의 합친 커밋을 그 작업의 것으로 보지 않는다", () => {
      expect(
        appsOf({
          merged: [["sample/repo#12", ["apps/store/a.ts"]]],
          madePrs: [{ pr: "other/repo#12", work: WORK }],
        }),
      ).toEqual(common);
    });
  });

  context("기준 브랜치의 세션인 경우", () => {
    it("워크트리에 바뀐 파일이 있어도 앱이 없다", () => {
      expect(
        appsOf(
          {
            branches: [["main", []]],
            uncommitted: [["main", ["apps/store/a.ts"]]],
          },
          "s:sess-1",
        ),
      ).toEqual(common);
    });
  });
});
