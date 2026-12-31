import { describeOldBun, readRequiredBun } from "./bun-version.ts";

type Handle = (request: Request) => Response | null | Promise<Response | null>;

const errorResponse = (error: string, status: number) =>
  Response.json({ error }, { status });

const isFromSelf = ({ headers }: Request, port: number | undefined) => {
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  const host = headers.get("Host");
  const origin = headers.get("Origin");

  return (
    host !== null &&
    hosts.includes(host) &&
    (origin === null || hosts.some((own) => origin === `http://${own}`))
  );
};

const exitOnOldBun = () => {
  const message = describeOldBun({
    current: Bun.version,
    required: readRequiredBun(),
  });
  if (message === null) return;

  console.error(message);
  process.exit(1);
};

const respond = async (request: Request, handle?: Handle) => {
  const handled = await handle?.(request);
  if (handled) return handled;

  const isHealth =
    request.method === "GET" && new URL(request.url).pathname === "/health";

  return isHealth
    ? Response.json({ status: "ok" })
    : new Response("Not Found", { status: 404 });
};

export function startServer({
  port,
  handle,
}: {
  port: number;
  /** 맡지 않은 요청이면 `null`을 낸다. */
  handle?: Handle;
}) {
  exitOnOldBun();

  return Bun.serve({
    // Bun의 기본값 0.0.0.0은 같은 네트워크의 다른 기기에도 열린다.
    hostname: "127.0.0.1",
    port,
    // Bun의 기본값은 10초 동안 보낸 것이 없는 연결을 답하기 전에도 끊는다.
    idleTimeout: 0,
    fetch: async (request, server) => {
      if (!isFromSelf(request, server.port)) {
        return errorResponse("forbidden-origin", 403);
      }

      try {
        return await respond(request, handle);
      } catch (error) {
        // 예외의 메시지와 스택에는 경로와 기록의 글이 들 수 있다.
        console.error(error instanceof Error ? error.name : typeof error);

        return errorResponse("unreadable", 500);
      }
    },
  });
}
