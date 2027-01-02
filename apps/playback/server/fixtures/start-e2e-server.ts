/**
 * 지어낸 기록을 쓴 뒤 그 기록만 읽는 서버를 켠다. 켤 때마다 추가한 프로젝트가 없다.
 * 부모의 환경을 물려주면 사용자의 기록을 가리키는 이름이 섞일 수 있어 새 환경을 만든다.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeE2eRecords } from "./write-e2e-records.ts";

const { home, ruleLog, hookLog, sessions, workLog } = writeE2eRecords(
  new Date(),
);
const configDir = join(home, ".config");

const server = Bun.spawn(
  [process.execPath, join(import.meta.dir, "../src/main.ts")],
  {
    env: {
      PATH: process.env.PATH,
      HOME: home,
      XDG_CONFIG_HOME: configDir,
      XDG_STATE_HOME: join(home, ".local", "state"),
      PLAYBACK_PORT: process.env.PLAYBACK_PORT,
      PLAYBACK_RULE_LOG_DIR: ruleLog,
      PLAYBACK_HOOK_LOG_DIR: hookLog,
      PLAYBACK_SESSION_LOG_DIR: sessions,
      PLAYBACK_WORK_LOG: workLog,
      PLAYBACK_OUTSIDE_HOOKS: join(configDir, "outside-hooks.txt"),
      PLAYBACK_HARNESS_DIR: join(home, "harness"),
      // 레포 안의 자료 폴더에는 서버가 색인을 저장하지 않는다.
      PLAYBACK_DATA_DIR: mkdtempSync(join(tmpdir(), "playback-e2e-")),
    },
    stdio: ["ignore", "inherit", "inherit"],
  },
);

process.exitCode = await server.exited;
