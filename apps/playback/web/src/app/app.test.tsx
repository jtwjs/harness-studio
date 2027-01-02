import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dayHandlers,
  sampleDay,
  samplePlaces,
  sampleFound,
  sampleProjects,
} from "@/entities/day/api/day.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { StatusResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  DAY_BEFORE,
  LAST_DAY,
  SHOP,
  WORKS,
  findBoard,
  findFloor,
  findScreen,
  folder,
  openAt,
  prepareApp,
  press,
  searchValue,
  status,
  tabs,
} from "./test/open-app.tsx";

const PARTS_PAGE = "부품";

const NOTES = "/p/sample-notes/timeline";

const openFolders = async () => {
  await findScreen("sample-shop");
  await press("기록 폴더 3개");

  return screen.findByRole("dialog", { name: "기록 폴더 3개" });
};

prepareApp();

describe("앱이 여는 화면", () => {
  context("맨 처음 주소나 모르는 주소를 연 경우", () => {
    it("가장 늦게까지 일한 프로젝트의 타임라인을 연다", async () => {
      for (const path of ["/", "/nowhere"]) {
        await openAt(path);

        expect(await findScreen("sample-shop")).toBeDefined();
        expect(window.location.pathname).toBe(SHOP);
        cleanup();
      }
    });
  });

  context("개발로 켜고 부품 페이지의 주소를 연 경우", () => {
    it("부품 페이지를 보여 준다", async () => {
      await openAt("/parts");

      expect(
        await screen.findByRole(
          "heading",
          { level: 1, name: PARTS_PAGE },
          { timeout: 10_000 },
        ),
      ).toBeDefined();
      expect(window.location.pathname).toBe("/parts");
    }, 15_000);
  });

  context("빌드한 화면에서 부품 페이지의 주소를 연 경우", () => {
    it("부품 페이지 없이 첫 화면을 보여 준다", async () => {
      vi.stubEnv("DEV", false);
      await openAt("/parts");

      expect(await findScreen("sample-shop")).toBeDefined();
      expect(screen.queryByRole("heading", { name: PARTS_PAGE })).toBeNull();
    });
  });
});

describe("프로젝트가 여럿인 기록", () => {
  context("옆 메뉴에서 다른 프로젝트를 누른 경우", () => {
    it("주소와 화면 이름이 그 프로젝트로 바뀌고, 뒤로 가면 돌아온다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await findScreen("sample-shop");
      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));

      expect(await findScreen("sample-notes")).toBeDefined();
      expect(window.location.pathname).toBe(NOTES);
      expect(searchValue("day")).toBeNull();
      expect(await screen.findByText("11-28에 한 작업 없음")).toBeDefined();

      act(() => window.history.back());
      expect(await findScreen("sample-shop")).toBeDefined();
      expect(searchValue("day")).toBe(DAY_BEFORE);
    });
  });

  it("만든 화면의 탭만 있다", async () => {
    await openAt(SHOP);
    await findScreen("sample-shop");

    expect(tabs()).toEqual(["타임라인", "작업", "장치"]);
  });

  context("규칙 기록의 폴더를 정하지 않은 경우", () => {
    it("어느 화면에서나 수가 적을 수 있다는 것과 채울 설정을 보인다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          folders: [
            folder("rule-log", "unset"),
            folder("hook-log"),
            folder("session-log"),
            folder("data"),
          ],
        }),
      );

      for (const path of [SHOP, WORKS]) {
        cleanup();
        await openAt(path);

        expect(
          await screen.findByText(
            "규칙 기록을 읽지 못했다. 막음과 위반이 실제보다 적을 수 있다. SAMPLE_RULE-LOG: 값이 비어 있다",
          ),
        ).toBeDefined();
      }
    });
  });

  context("못 읽은 기록 폴더가 있는 경우", () => {
    it("기록 폴더 단추에 그 수를 보인다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          folders: [
            folder("rule-log", "unset"),
            folder("hook-log"),
            folder("session-log"),
            folder("data"),
          ],
        }),
      );
      await openAt(SHOP);

      expect(
        await screen.findByRole("button", {
          name: "기록 폴더 2개, 못 읽은 폴더 1개",
        }),
      ).toBeDefined();
    });
  });
});

describe("색인의 알림", () => {
  const PROBLEM = /^색인을 저장하지 못해 켤 때마다 다시 읽는다/;
  const withIndex = (over: Partial<StatusResponse["index"]>) => ({
    ...status,
    index: { ...status.index, ...over },
  });

  context("색인을 만드는 중인 경우", () => {
    it("읽은 파일 수를 다시 받아 보이고, 끝나면 지우고 더 부르지 않는다", async () => {
      const answers: Partial<StatusResponse["index"]>[] = [
        {
          projects: ["sample-shop"],
          state: "building",
          readFiles: 1204,
          totalFiles: 3310,
        },
        {
          projects: ["sample-shop"],
          state: "building",
          readFiles: 2500,
          totalFiles: 3310,
        },
        { state: "ready", readFiles: 3310, totalFiles: 3310 },
      ];
      let asked = 0;
      server.use(
        ruleHandlers.changingStatus(() => {
          const answer = answers[Math.min(asked, answers.length - 1)];
          asked += 1;

          return withIndex(answer ?? {});
        }),
      );
      await openAt(SHOP);

      expect(
        await screen.findByText(
          "sample-shop의 기록을 읽는 중 · 파일 1,204/3,310",
        ),
      ).toBeDefined();
      expect(
        await screen.findByText(
          "sample-shop의 기록을 읽는 중 · 파일 2,500/3,310",
          undefined,
          {
            timeout: 4000,
          },
        ),
      ).toBeDefined();
      await waitFor(
        () => {
          expect(screen.queryByText(/기록을 읽는 중/)).toBeNull();
        },
        { timeout: 4000 },
      );
      expect(asked).toBe(3);

      await act(() => new Promise<void>((done) => setTimeout(done, 2500)));
      expect(asked).toBe(3);
    }, 20_000);

    it("파일 수를 아직 모르면 수를 쓰지 않는다", async () => {
      server.use(
        ruleHandlers.status(
          withIndex({ state: "building", projects: ["sample-shop"] }),
        ),
      );
      await openAt(SHOP);

      expect(
        await screen.findByText("sample-shop의 기록을 읽는 중"),
      ).toBeDefined();
    });
  });

  context("색인을 저장하지 못한 경우", () => {
    it.each([
      ["inside-repo", "자료 폴더가 레포 안이다"],
      ["inside-records", "자료 폴더가 기록 폴더 안이다"],
      ["denied", "자료 폴더에 쓸 권한이 없다"],
    ] as const)("까닭을 보인다: %s", async (problem, reason) => {
      server.use(ruleHandlers.status(withIndex({ problem })));
      await openAt(SHOP);

      expect((await screen.findByText(PROBLEM)).textContent).toBe(
        `색인을 저장하지 못해 켤 때마다 다시 읽는다 · ${reason}`,
      );
    });

    it("받는 동안 닫으면 받은 뒤에도, 다른 프로젝트로 옮겨도 다시 뜨지 않는다", async () => {
      let release: () => void = () => undefined;
      const held = new Promise<void>((done) => {
        release = done;
      });
      server.use(
        ruleHandlers.status(withIndex({ problem: "denied" })),
        dayHandlers.heldProjects(held, sampleProjects),
      );
      await openAt(SHOP);
      await screen.findByText(PROBLEM);
      await press("알림 닫기");
      expect(screen.queryByText(PROBLEM)).toBeNull();

      release();
      expect(await findBoard()).toBeDefined();
      expect(screen.queryByText(PROBLEM)).toBeNull();

      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));
      expect(await findScreen("sample-notes")).toBeDefined();
      expect(screen.queryByText(PROBLEM)).toBeNull();
    });
  });
});

describe("지워진 폴더에서 시작한 세션이 있는 기록", () => {
  context("기록 폴더 창을 연 경우", () => {
    it("짐작해 합친 세션과 뺀 세션의 수를 보인다", async () => {
      const [shop, ...others] = sampleProjects.projects;
      if (!shop) throw new Error("견본에 프로젝트가 없다");
      server.use(
        dayHandlers.projects({
          ...sampleProjects,
          projects: [{ ...shop, key: "shop-key" }, ...others],
        }),
        dayHandlers.day("shop-key", LAST_DAY, sampleDay),
        dayHandlers.places({
          ...samplePlaces,
          guessed: [{ project: "shop-key", sessions: 12 }],
        }),
      );
      await openAt("/p/shop-key/timeline");
      const dialog = await openFolders();

      expect(await within(dialog).findByText(/추정/)).toBeDefined();
      const rows = within(dialog)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent);
      expect(rows).toContainEqual(
        expect.stringMatching(/^sample-shop.*세션 12/),
      );
      expect(within(dialog).getByText("세션 3")).toBeDefined();
    });
  });

  context("짐작한 세션도 뺀 세션도 없는 경우", () => {
    it("폴더만 보인다", async () => {
      let answered = 0;
      server.use(
        dayHandlers.places({
          ...samplePlaces,
          guessed: [],
          unknown: { sessions: 0 },
        }),
      );
      server.events.on("response:mocked", ({ request }) => {
        if (request.url.endsWith("/api/session-places")) answered += 1;
      });
      await openAt(SHOP);
      const dialog = await openFolders();
      await waitFor(() => {
        expect(answered).toBe(1);
      });

      expect(within(dialog).getByText("/sample/session-log")).toBeDefined();
      expect(within(dialog).queryByText(/추정|세션 \d/)).toBeNull();
    });
  });

  context("그 수를 받지 못한 경우", () => {
    it("폴더는 그대로 두고 까닭을 보이고, 다시 시도하면 수가 보인다", async () => {
      server.use(dayHandlers.failedPlaces(), dayHandlers.places(samplePlaces));
      await openAt(SHOP);
      const dialog = await openFolders();
      const retry = await within(dialog).findByRole("button", {
        name: "다시 시도",
      });
      expect(within(dialog).getByText("/sample/session-log")).toBeDefined();
      await userEvent.click(retry);

      expect(await within(dialog).findByText("세션 3")).toBeDefined();
    });
  });
});

describe("기록 폴더의 단추", () => {
  context("기록 폴더의 상태를 받지 못한 경우", () => {
    it("까닭을 띠에 보이고, 다시 시도하면 폴더 단추가 보인다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      expect(
        await screen.findByText(
          "기록 폴더를 받지 못했어요. 서버가 기록을 읽지 못했어요.",
        ),
      ).toBeDefined();
      server.use(ruleHandlers.status(status));
      await press("다시 시도");

      expect(
        await screen.findByRole("button", { name: "기록 폴더 3개" }),
      ).toBeDefined();
      expect(screen.queryByText(/^기록 폴더를 받지 못했어요/)).toBeNull();
    });
  });
});

describe("프로젝트 목록", () => {
  context("창으로 돌아와 프로젝트 목록을 다시 받다 실패한 경우", () => {
    it("앞의 목록을 두고 알리고, 다시 시도하면 지운다", async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedProjects());
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      expect(
        await screen.findByText(
          "프로젝트 목록을 다시 받지 못했어요. 앞의 목록이에요.",
        ),
      ).toBeDefined();
      server.use(dayHandlers.projects(sampleProjects));
      await press("다시 시도");

      await waitFor(() => {
        expect(screen.queryByText(/앞의 목록이에요\.$/)).toBeNull();
      });
      expect(screen.getByRole("link", { name: "sample-notes" })).toBeDefined();
    });
  });

  context("프로젝트 목록을 못 쓰는 경우", () => {
    context("서버가 답하지 않는 경우", () => {
      it("까닭을 보이고, 다시 시도하면 화면이 열린다", async () => {
        server.use(dayHandlers.silentProjects());
        await openAt("/");
        expect(
          await screen.findByRole("heading", { name: "서버에 닿지 못했어요" }),
        ).toBeDefined();
        await press("다시 시도");

        expect(await findScreen("sample-shop")).toBeDefined();
      });
    });

    context("읽은 기록 폴더가 하나도 없는 경우", () => {
      it("비어 있는 설정의 이름을 보인다", async () => {
        server.use(
          dayHandlers.projects({ ...sampleProjects, projects: [] }),
          dayHandlers.found({ ...sampleFound, projects: [] }),
          ruleHandlers.status({
            ...status,
            folders: [
              folder("rule-log", "unset"),
              folder("hook-log", "missing"),
              folder("session-log", "missing"),
              folder("data"),
            ],
          }),
        );
        await openAt("/");

        expect(
          await screen.findByRole("heading", { name: "아직 읽은 폴더가 없다" }),
        ).toBeDefined();
        expect(screen.getByText(/SAMPLE_RULE-LOG/)).toBeDefined();
        expect(
          screen.queryByRole("heading", { name: "프로젝트를 찾지 못했어요" }),
        ).toBeNull();
      });
    });
  });
});

describe("알림에 있는 「다시 시도」를 키로 누른 뒤의 초점", () => {
  const retryByKey = async () => {
    const retry = await screen.findByRole("button", { name: "다시 시도" });
    act(() => retry.focus());
    await userEvent.keyboard("{Enter}");
  };
  const holdFailure = (
    handlerOf: (released: Promise<void>) => Parameters<typeof server.use>[0],
  ) => {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    server.use(handlerOf(released));

    return release;
  };
  const returnToWindow = () =>
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

  context("기록 폴더의 상태를 받은 경우", () => {
    it("본문으로 간다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      await findFloor();
      await screen.findByText(/^기록 폴더를 받지 못했어요/);
      server.use(ruleHandlers.status(status));
      await retryByKey();
      await screen.findByRole("button", { name: "기록 폴더 3개" });

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("기록 폴더의 상태를 또 받지 못한 경우", () => {
    it("「다시 시도」에 있다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      await findFloor();
      await screen.findByText(/^기록 폴더를 받지 못했어요/);
      const release = holdFailure(ruleHandlers.heldFailedStatus);
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/^기록 폴더를 받지 못했어요/)).toBeNull();
      });
      release();

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "다시 시도" }),
        );
      });
    });
  });

  context("프로젝트 목록을 다시 받은 경우", () => {
    it("본문으로 간다", async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedProjects());
      returnToWindow();
      await screen.findByText(/앞의 목록이에요\.$/);
      server.use(dayHandlers.projects(sampleProjects));
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/앞의 목록이에요\.$/)).toBeNull();
      });

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("하루를 다시 받다 실패한 줄인 경우", () => {
    const openStaleDay = async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedDay("sample-shop", LAST_DAY));
      returnToWindow();
      await screen.findByText(/^마지막 \d/);
    };

    it("받으면 타임라인으로 간다", async () => {
      await openStaleDay();
      server.use(dayHandlers.day("sample-shop", LAST_DAY, sampleDay));
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/^마지막 \d/)).toBeNull();
      });

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("region", { name: "타임라인" }),
        );
      });
    });

    it("또 실패하면 「다시 시도」에 있다", async () => {
      await openStaleDay();
      const release = holdFailure((released) =>
        dayHandlers.changingDay("sample-shop", LAST_DAY, async () => {
          await released;

          return null;
        }),
      );
      await retryByKey();
      await screen.findByText("받는 중");
      release();

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "다시 시도" }),
        );
      });
    });
  });
});

describe("화면 위의 알림", () => {
  context("화면 위의 알림을 닫은 경우", () => {
    it("남은 알림의 닫기 단추로, 없으면 본문으로 초점이 간다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          index: { ...status.index, problem: "denied" },
        }),
      );
      await openAt(`${SHOP}?work=nowhere`);
      await screen.findByText("주소의 작업을 기록에서 찾지 못했어요.");
      const [first, second] = await screen.findAllByRole("button", {
        name: "알림 닫기",
      });
      if (!first || !second) throw new Error("알림이 둘이 아니다");
      await userEvent.click(first);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "알림 닫기" }),
        ).toHaveLength(1);
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "알림 닫기" }),
        );
      });
      await press("알림 닫기");
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });
});

describe("머리 줄의 모드 바꾸기", () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it("누를 때마다 모드가 바뀌고, 단추의 이름은 다음에 바뀔 모드다", async () => {
    for (const path of [SHOP, WORKS]) {
      cleanup();
      localStorage.clear();
      await openAt(path);
      await findScreen("sample-shop");
      const head = within(screen.getByRole("main"));

      await userEvent.click(
        head.getByRole("button", { name: "어두운 모드로 바꾸기" }),
      );
      expect(document.documentElement.dataset.theme).toBe("dark");

      await userEvent.click(
        head.getByRole("button", { name: "밝은 모드로 바꾸기" }),
      );
      expect(document.documentElement.dataset.theme).toBe("light");
    }
  });
});

describe("옆 메뉴에서 연 창", () => {
  context("창의 바깥을 누른 경우", () => {
    it("창이 닫히고 초점이 연 단추로 돌아간다", async () => {
      await openAt(SHOP);
      const dialog = await openFolders();
      const outside = dialog.parentElement;
      if (!outside) throw new Error("창의 바깥이 없다");
      await userEvent.click(outside);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "기록 폴더 3개" }),
      );
    });
  });
});
