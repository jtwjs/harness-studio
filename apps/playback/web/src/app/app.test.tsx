import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render } from "@/shared/test/render.tsx";

const FIRST_SCREEN = "playback";
const PARTS_PAGE = "부품";

// 개발인지 빌드인지를 모듈을 읽을 때 정할 수도 있어, 열 때마다 새로 읽는다.
const openAt = async (path: string) => {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { App } = await import("./app.tsx");
  render(<App />);
};

describe("앱이 여는 화면", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("맨 처음 주소를 연 경우", () => {
    test("첫 화면을 보여 준다", async () => {
      await openAt("/");

      expect(
        screen.getByRole("heading", { level: 1, name: FIRST_SCREEN }),
      ).toBeDefined();
    });
  });

  describe("개발로 켜고 부품 페이지의 주소를 연 경우", () => {
    test("부품 페이지를 보여 준다", async () => {
      await openAt("/parts");

      expect(
        await screen.findByRole(
          "heading",
          { level: 1, name: PARTS_PAGE },
          { timeout: 10_000 },
        ),
      ).toBeDefined();
      expect(screen.queryByRole("heading", { name: FIRST_SCREEN })).toBeNull();
    }, 15_000);
  });

  describe("빌드한 화면에서 부품 페이지의 주소를 연 경우", () => {
    test("부품 페이지 없이 첫 화면을 보여 준다", async () => {
      vi.stubEnv("DEV", false);
      await openAt("/parts");

      expect(
        screen.getByRole("heading", { level: 1, name: FIRST_SCREEN }),
      ).toBeDefined();
      expect(screen.queryByRole("heading", { name: PARTS_PAGE })).toBeNull();
    });
  });
});
