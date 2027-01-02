import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  readServerPort,
  readWebPort,
} from "@harness-studio/playback-server/ports";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const FONT_LICENSES = {
  geist: "@fontsource-variable/geist/LICENSE",
  "geist-mono": "@fontsource-variable/geist-mono/LICENSE",
  pretendard: "pretendard/dist/LICENSE.txt",
};

const { resolve } = createRequire(import.meta.url);

// build.license는 JS로 묶인 것만 적는다. 글꼴은 CSS로 들어와 거기서 빠진다.
const fontLicenses = (): Plugin => ({
  name: "font-licenses",
  apply: "build",
  generateBundle() {
    for (const [font, file] of Object.entries(FONT_LICENSES)) {
      this.emitFile({
        type: "asset",
        fileName: `licenses/${font}.txt`,
        source: readFileSync(resolve(file), "utf8"),
      });
    }
  },
});

export default defineConfig({
  // 라우터 플러그인이 react() 뒤에 있으면 오류 없이 라우트가 안 만들어진다.
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      // 켜 두면 라우트의 컴포넌트가 import.meta.hot.data에 남아, vi.resetModules() 뒤에도 옛 모듈의 것이 그려진다.
      codeSplittingOptions: { addHmr: process.env.VITEST === undefined },
    }),
    react(),
    tailwindcss(),
    fontLicenses(),
  ],
  build: { license: { fileName: "licenses/packages.md" } },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: readWebPort(process.env),
    strictPort: true,
    // 글자로만 줘야 Host가 서버의 주소로 바뀌어 서버의 출처 검사를 지난다.
    proxy: { "/api": `http://127.0.0.1:${readServerPort(process.env)}` },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./src/shared/test/setup.ts"],
    testTimeout: 20_000,
  },
});
