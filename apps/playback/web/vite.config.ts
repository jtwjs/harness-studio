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
import type { Plugin, ProxyOptions } from "vite";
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

const webPort = readWebPort(process.env);
const webOrigin = `http://localhost:${webPort}`;
const serverUrl = `http://127.0.0.1:${readServerPort(process.env)}`;

/**
 * 서버는 제 주소가 적힌 요청만 받는데, 브라우저는 저장하는 요청에 화면의 주소를 적는다.
 * 화면의 주소만 바꾼다. 다른 출처까지 바꾸면 남의 페이지가 보낸 저장이 서버의 출처 검사를 지난다.
 */
const apiProxy: ProxyOptions = {
  target: serverUrl,
  changeOrigin: true,
  configure: (proxy) => {
    proxy.on("proxyReq", (proxyRequest, { headers }) => {
      if (headers.origin === webOrigin) {
        proxyRequest.setHeader("origin", serverUrl);
      }
    });
  },
};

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
    port: webPort,
    strictPort: true,
    proxy: { "/api": apiProxy },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./src/shared/test/setup.ts"],
    testTimeout: 20_000,
  },
});
