import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readConfig } from "../config.ts";
import { context } from "../test/bdd.ts";
import { openIndexStore } from "./session-index-store.ts";

const shapeOf = (db: Database) =>
  db
    .query<{ name: string; sql: string | null }, []>(
      "SELECT name, sql FROM sqlite_master ORDER BY name",
    )
    .all();

describe("색인을 두는 파일", () => {
  let root: string;
  let dataDir: string;
  let file: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-index-store-"));
    dataDir = join(root, "playback");
    file = join(dataDir, "session-index.sqlite");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const open = (repoRoots: string[] = []) =>
    openIndexStore({
      config: readConfig({ PLAYBACK_DATA_DIR: dataDir }, root),
      repoRoots,
    });

  context("앞에 만든 파일의 표가 지금 꼴과 다른 경우", () => {
    it("버리고 지금 꼴로 다시 만든다", () => {
      const first = open();
      const shape = shapeOf(first.db);
      first.db.close();
      expect(shape.length).toBeGreaterThan(0);

      rmSync(dataDir, { recursive: true });
      mkdirSync(dataDir);
      const old = new Database(file, { create: true });
      for (const { name, sql } of shape) {
        if (sql?.startsWith("CREATE TABLE")) {
          old.run(`CREATE TABLE "${name}" (old_column TEXT)`);
          old.run(`INSERT INTO "${name}" VALUES ('old')`);
        }
      }
      old.close();

      const { db, problem } = open();
      expect(problem).toBeNull();
      expect(shapeOf(db)).toEqual(shape);
      db.close();
    });
  });

  context("이미 있는 자료 폴더인 경우", () => {
    it("폴더의 권한은 그대로 두고 색인 파일만 본인이 읽게 한다", () => {
      mkdirSync(dataDir);
      chmodSync(dataDir, 0o755);
      open().db.close();

      expect(statSync(dataDir).mode & 0o777).toBe(0o755);
      expect(statSync(file).mode & 0o777).toBe(0o600);
    });
  });

  context("자료 폴더가 레포 안인 경우", () => {
    it("파일을 만들지 않고 메모리에 연다", () => {
      const { db, problem } = open([root]);

      expect(problem).toBe("inside-repo");
      expect(db.filename).toBe(":memory:");
      expect(existsSync(dataDir)).toBe(false);
      db.close();
    });
  });
});
