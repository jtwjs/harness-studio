import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import { render } from "@/shared/test/render.tsx";

const stubSystemTheme = (theme: "light" | "dark") => {
  vi.stubGlobal("matchMedia", (query: string) =>
    Object.assign(new EventTarget(), {
      matches: query === `(prefers-color-scheme: ${theme})`,
      media: query,
    }),
  );
};

// 판의 저장소는 모듈에 하나라, 화면을 새로 여는 것은 모듈을 새로 읽는 것이다.
const openApp = async () => {
  vi.resetModules();
  const { AppProviders } = await import("./app-providers.tsx");

  return render(<AppProviders>화면</AppProviders>);
};

describe("판을 바꾼 적이 없는 사용자", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  context("시스템이 어두운 모드인 경우", () => {
    it("화면을 열면 어두운 모드로 보인다", async () => {
      stubSystemTheme("dark");

      await openApp();

      expect(document.documentElement.dataset.theme).toBe("dark");
    });
  });

  context("시스템이 밝은 모드인 경우", () => {
    it("화면을 열면 밝은 모드로 보인다", async () => {
      stubSystemTheme("light");

      await openApp();

      expect(document.documentElement.dataset.theme).toBe("light");
    });
  });
});
