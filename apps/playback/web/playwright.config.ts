import { defineConfig, devices } from "@playwright/test";

// 늘 쓰는 포트에는 사용자가 켜 둔 서버가 있을 수 있다.
const PORTS = { PLAYBACK_PORT: "4360", PLAYBACK_WEB_PORT: "5360" };
const WEB_URL = `http://localhost:${PORTS.PLAYBACK_WEB_PORT}`;

export default defineConfig({
  testDir: "e2e/specs",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: { baseURL: WEB_URL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // 다른 작업 폴더의 서버에 붙지 않게 켜져 있는 서버를 다시 쓰지 않는다.
  webServer: [
    {
      name: "server",
      command: "bun fixtures/start-e2e-server.ts",
      cwd: "../server",
      url: `http://127.0.0.1:${PORTS.PLAYBACK_PORT}/health`,
      env: PORTS,
      reuseExistingServer: false,
    },
    {
      name: "web",
      command: "bun run dev",
      url: WEB_URL,
      env: PORTS,
      reuseExistingServer: false,
    },
  ],
});
