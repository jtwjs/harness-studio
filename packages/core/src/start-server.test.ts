import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { startServer } from "./start-server.ts";

describe("startServer", () => {
  let server: ReturnType<typeof startServer>;

  beforeEach(() => {
    server = startServer({ port: 0 });
  });

  afterEach(async () => {
    await server.stop(true);
  });

  test("/health에 상태 ok로 답한다", async () => {
    const response = await fetch(new URL("/health", server.url));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  test("없는 경로에는 404로 답한다", async () => {
    const response = await fetch(new URL("/missing", server.url));

    expect(response.status).toBe(404);
  });

  test("이 컴퓨터에서만 접속할 수 있는 주소에 묶인다", () => {
    expect(server.hostname).toBe("127.0.0.1");
  });
});
