import { startServer } from "@harness-studio/core";

const server = startServer({ port: 4310 });

console.log(`playback server: ${server.url.href}`);
