import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "@/shared/msw/server.ts";
import { FakeEventSource } from "./event-source.ts";

Object.assign(globalThis, { EventSource: FakeEventSource });

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  server.events.removeAllListeners();
  FakeEventSource.opened = [];
});

afterAll(() => {
  server.close();
});
