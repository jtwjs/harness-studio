import { homedir } from "node:os";
import { startServer } from "@harness-studio/core";
import { readConfig } from "./config.ts";
import { createHandler } from "./routes.ts";

const home = homedir();
const server = startServer({
  port: 4310,
  handle: createHandler({
    config: readConfig(process.env, home),
    home,
    now: () => new Date(),
  }),
});

console.log(`playback server: ${server.url.href}`);
