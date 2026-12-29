export function startServer({ port }: { port: number }) {
  return Bun.serve({
    // Bun의 기본값 0.0.0.0은 같은 네트워크의 다른 기기에도 열린다.
    hostname: "127.0.0.1",
    port,
    routes: {
      "/health": { GET: () => Response.json({ status: "ok" }) },
    },
    fetch: () => new Response("Not Found", { status: 404 }),
  });
}
