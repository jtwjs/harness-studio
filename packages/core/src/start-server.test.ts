import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { startServer } from "./start-server.ts";
import { context } from "./test/bdd.ts";

type Handle = Parameters<typeof startServer>[0]["handle"];

describe("startServer", () => {
  let server: ReturnType<typeof startServer> | undefined;

  const start = (handle?: Handle) => {
    server = startServer({ port: 0, handle });

    return server;
  };

  const ask = (path: string, headers: Record<string, string> = {}) => {
    const { url } = server ?? start();

    return fetch(new URL(path, url), { headers });
  };

  afterEach(async () => {
    await server?.stop(true);
    server = undefined;
  });

  it("/health에 상태 ok로 답한다", async () => {
    const response = await ask("/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("없는 경로에는 404로 답한다", async () => {
    const response = await ask("/missing");

    expect(response.status).toBe(404);
  });

  it("이 컴퓨터에서만 접속할 수 있는 주소에 묶인다", () => {
    expect(start().hostname).toBe("127.0.0.1");
  });

  context("앱이 응답을 낸 경우", () => {
    it("그 응답을 돌려준다", async () => {
      start((request) =>
        Promise.resolve(Response.json({ path: new URL(request.url).pathname })),
      );

      const response = await ask("/api/sample");

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ path: "/api/sample" });
    });
  });

  it("앱이 맡지 않은 경로는 처음부터 있던 경로로 간다", async () => {
    start(() => null);

    expect((await ask("/health")).status).toBe(200);
    expect((await ask("/missing")).status).toBe(404);
  });

  context("앱의 응답이 10초 넘게 걸리는 경우", () => {
    it("연결을 끊지 않고 그 응답을 돌려준다", async () => {
      start(async () => {
        await Bun.sleep(14_000);

        return Response.json({ late: true });
      });

      const response = await ask("/api/sample");

      expect(await response.json()).toEqual({ late: true });
    }, 30_000);
  });

  context("앱이 예외를 던진 경우", () => {
    it("500으로 답하고 예외의 글을 내보내지 않는다", async () => {
      const log = spyOn(console, "error").mockImplementation(() => undefined);
      start(() => Promise.reject(new TypeError("secret-path")));

      const response = await ask("/api/sample");
      const logged = JSON.stringify(log.mock.calls);
      log.mockRestore();

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "unreadable" });
      expect(logged).toContain("TypeError");
      expect(logged).not.toContain("secret-path");
    });
  });

  describe("요청이 온 곳을 보기", () => {
    it("출처 머리가 없는 요청은 받는다", async () => {
      expect((await ask("/health")).status).toBe(200);
    });

    it("서버 자신의 주소가 적힌 요청은 받고 다른 출처에 열어 주는 머리는 붙이지 않는다", async () => {
      const { port } = start();

      for (const host of [`127.0.0.1:${port}`, `localhost:${port}`]) {
        const response = await ask("/health", {
          Host: host,
          Origin: `http://${host}`,
        });

        expect(response.status).toBe(200);
        expect(response.headers.has("Access-Control-Allow-Origin")).toBe(false);
      }
    });

    context("호스트 이름이 서버 자신의 주소가 아닌 경우", () => {
      it("403으로 거절한다", async () => {
        const { port } = start();
        const response = await ask("/health", {
          Host: `rebound.example:${port}`,
        });

        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({ error: "forbidden-origin" });
      });
    });

    context("출처가 서버 자신의 주소가 아닌 경우", () => {
      it("403으로 거절한다", async () => {
        for (const origin of ["https://other.example", "null"]) {
          const response = await ask("/health", { Origin: origin });

          expect(response.status).toBe(403);
          expect(await response.json()).toEqual({ error: "forbidden-origin" });
        }
      });
    });

    context("출처의 포트만 다른 경우", () => {
      it("403으로 거절한다", async () => {
        const { port } = start();
        const response = await ask("/health", {
          Origin: `http://127.0.0.1:${(port ?? 0) + 1}`,
        });

        expect(response.status).toBe(403);
      });
    });

    it("거절한 요청은 앱이 넘긴 경로까지 가지 않는다", async () => {
      const seen: string[] = [];
      start((request) => {
        seen.push(request.url);

        return null;
      });

      await ask("/api/sample", { Origin: "https://other.example" });

      expect(seen).toEqual([]);
    });
  });
});
