import { homedir } from "node:os";
import { startServer } from "@harness-studio/core";
import { readConfig } from "./config.ts";
import { createPlayback } from "./routes.ts";

const home = homedir();
const { handle, readAhead } = createPlayback({
  config: readConfig(process.env, home),
  home,
  now: () => new Date(),
});
const server = startServer({ port: 4310, handle });

console.log(`playback server: ${server.url.href}`);
void readAhead();
