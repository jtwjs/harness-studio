import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  appendFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileMemory } from "./file-memory.ts";

const WRITTEN_AT = new Date("2026-12-01T01:00:00.000Z");

let dir: string;
let opened: string[];

const write = (name: string, text: string) => {
  const file = join(dir, name);
  writeFileSync(file, text);
  utimesSync(file, WRITTEN_AT, WRITTEN_AT);

  return file;
};

const readText = (file: string): Promise<string | null> => {
  opened.push(file);

  return Promise.resolve(readFileSync(file, "utf8"));
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-file-memory-"));
  opened = [];
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("파일의 메모리", () => {
  test("넘긴 파일마다 읽은 값을 낸다", async () => {
    const files = [write("a.txt", "a"), write("b.txt", "b")];

    const values = await createFileMemory(readText).readAll(files);

    expect([...values.values()].sort()).toEqual(["a", "b"]);
    expect([...values.keys()].sort()).toEqual(files);
  });

  describe("파일 둘 가운데 하나만 자란 경우", () => {
    test("자란 파일만 다시 읽는다", async () => {
      const [same, grown] = [write("same.txt", "a"), write("grown.txt", "b")];
      const memory = createFileMemory(readText);
      await memory.readAll([same, grown]);
      opened = [];
      appendFileSync(grown, "c");
      utimesSync(grown, WRITTEN_AT, WRITTEN_AT);

      const values = await memory.readAll([same, grown]);

      expect(opened).toEqual([grown]);
      expect(values.get(same)).toBe("a");
      expect(values.get(grown)).toBe("bc");
    });
  });

  describe("크기는 같고 고친 시각만 다른 경우", () => {
    test("다시 읽는다", async () => {
      const file = write("a.txt", "a");
      const memory = createFileMemory(readText);
      await memory.readAll([file]);
      writeFileSync(file, "b");

      expect((await memory.readAll([file])).get(file)).toBe("b");
    });
  });

  describe("같은 파일을 동시에 두 번 부른 경우", () => {
    test("한 번만 읽고 둘 다 같은 값을 받는다", async () => {
      const file = write("a.txt", "a");
      const memory = createFileMemory(readText);

      const [first, second] = await Promise.all([
        memory.readAll([file]),
        memory.readAll([file]),
      ]);

      expect(opened).toEqual([file]);
      expect(first.get(file)).toBe("a");
      expect(second.get(file)).toBe("a");
    });
  });

  describe("앞에 읽은 파일을 넘기지 않은 경우", () => {
    test("그 값을 버려 다음에 넘기면 다시 읽는다", async () => {
      const [kept, dropped] = [write("a.txt", "a"), write("b.txt", "b")];
      const memory = createFileMemory(readText);
      await memory.readAll([kept, dropped]);
      await memory.readAll([kept]);
      opened = [];

      await memory.readAll([kept, dropped]);

      expect(opened).toEqual([dropped]);
    });
  });

  describe("파일이 없거나 읽지 못한 경우", () => {
    test("빈 값을 내고 들고 있지 않아 다음에 다시 읽는다", async () => {
      const [missing, unreadable] = [
        join(dir, "missing.txt"),
        write("a.txt", "a"),
      ];
      let canRead = false;
      const memory = createFileMemory((file) =>
        Promise.resolve(canRead && file === unreadable ? "a" : null),
      );

      const first = await memory.readAll([missing, unreadable]);
      canRead = true;
      const second = await memory.readAll([unreadable]);

      expect([first.get(missing), first.get(unreadable)]).toEqual([null, null]);
      expect(second.get(unreadable)).toBe("a");
    });
  });

  describe("읽기가 예외를 던진 경우", () => {
    test("읽는 중에 머물지 않고 다음에 다시 읽는다", async () => {
      const file = write("a.txt", "a");
      let isBroken = true;
      const memory = createFileMemory(() =>
        isBroken ? Promise.reject(new Error("sample")) : Promise.resolve("a"),
      );
      const failed = await memory.readAll([file]).catch(() => "failed");
      isBroken = false;

      expect(failed).toBe("failed");
      expect(memory.isReading()).toBe(false);
      expect((await memory.readAll([file])).get(file)).toBe("a");
    });
  });

  describe("한도보다 많은 파일을 넘긴 경우", () => {
    test("한꺼번에 다 열지 않고 모두 읽는다", async () => {
      const files = Array.from({ length: 200 }, (_, index) =>
        write(`${index}.txt`, "a"),
      );
      const running = { now: 0, most: 0 };
      const memory = createFileMemory(async () => {
        running.now += 1;
        running.most = Math.max(running.most, running.now);
        await Bun.sleep(0);
        running.now -= 1;

        return "a";
      });

      const values = await memory.readAll(files);

      expect(values.size).toBe(200);
      expect(running.most).toBeLessThan(100);
    });
  });

  test("읽는 동안만 읽는 중이라고 낸다", async () => {
    const file = write("a.txt", "a");
    const gate = Promise.withResolvers<string>();
    const memory = createFileMemory(() => gate.promise);
    expect(memory.isReading()).toBe(false);

    const reading = memory.readAll([file]);
    expect(memory.isReading()).toBe(true);
    gate.resolve("a");
    await reading;

    expect(memory.isReading()).toBe(false);
  });
});
