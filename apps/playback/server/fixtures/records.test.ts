import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createHookLogReader } from "../src/sources/hook-log.ts";
import {
  denyLine,
  hookLine,
  judgeLine,
  loadLine,
  signalLine,
  stageLine,
  trackLine,
} from "./records.ts";

type Kind = { at: (string | null)[]; keys: Record<string, string> };
type Definitions = {
  version: number;
  records: {
    "hook-log": {
      columns: { name: string }[];
      results: Record<string, { group: string }>;
    };
    "rule-log": { kinds: Kind[] };
    "work-log": {
      keys: Record<string, string>;
      values: { kind: Record<string, string> };
    };
  };
};

/** 작업 기록이 처음 적힌 정의의 판이다. 만든 기록은 이 판부터의 꼴을 따른다. */
const FIRST_VERSION = 3;

/** 하네스가 없거나, 마지막에 켜진 세션이 더 낮은 판을 쓰면 `null`이다. */
const readDefinitions = (): Definitions["records"] | null => {
  try {
    const configDir = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
    const harnessDir =
      process.env.PLAYBACK_HARNESS_DIR ||
      readFileSync(
        join(configDir, "claude-harness", "plugin-root"),
        "utf8",
      ).trim();
    const text = readFileSync(join(harnessDir, "records.json"), "utf8");

    const { version, records } = JSON.parse(text) as Definitions;

    return version >= FIRST_VERSION ? records : null;
  } catch {
    return null;
  }
};

const definitions = readDefinitions();

const parse = (line: string) =>
  JSON.parse(line) as { at: string | null; kind: string };

const unknownKeys = (line: string, keys: Record<string, string>) =>
  Object.keys(parse(line)).filter((key) => !(key in keys));

describe.skipIf(definitions === null)(
  "깔린 하네스가 적어 둔 기록의 꼴과 만든 기록",
  () => {
    const known = definitions as Definitions["records"];

    it("규칙 기록의 줄은 그 종류에 있는 칸만 쓴다", () => {
      const lines = [
        denyLine(),
        judgeLine(),
        judgeLine({ at: null }),
        loadLine(),
        signalLine(),
      ];

      for (const line of lines) {
        const { at } = parse(line);
        const kind = known["rule-log"].kinds.find((own) => own.at.includes(at));
        expect(kind, `종류 ${at}`).toBeDefined();
        expect(unknownKeys(line, kind?.keys ?? {})).toEqual([]);
      }
    });

    it("작업 기록의 줄은 있는 칸과 종류만 쓴다", () => {
      const { keys, values } = known["work-log"];

      for (const line of [trackLine(), stageLine()]) {
        expect(unknownKeys(line, keys)).toEqual([]);
        expect(Object.keys(values.kind)).toContain(parse(line).kind);
      }
    });

    it("훅 기록의 줄은 칸의 차례가 같고, 결과 낱말의 묶음도 같다", async () => {
      const { columns, results } = known["hook-log"];
      const cells = hookLine({
        at: "t",
        repo: "repo",
        hook: "hook",
        word: "result",
        ms: 0,
        detail: "detail",
        session: "session",
        call: "call",
        origin: "origin",
        branch: "branch",
        stage: "stage",
        stageBy: "stage_by",
        mainRepo: "main_repo",
        track: "track",
      }).split("\t");
      expect(cells.with(4, "ms")).toEqual(
        columns.slice(0, cells.length).map(({ name }) => name),
      );

      const dir = mkdtempSync(join(tmpdir(), "pb-records-"));
      try {
        writeFileSync(
          join(dir, "2026-12.tsv"),
          Object.keys(results)
            .map((word) => `${hookLine({ word })}\n`)
            .join(""),
        );
        const { lines } = await createHookLogReader(dir)();

        expect(
          Object.fromEntries(
            lines.map(({ word, outcome }): [string, string] => [word, outcome]),
          ),
        ).toEqual(
          Object.fromEntries(
            Object.entries(results).map(([word, { group }]) => [word, group]),
          ),
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  },
);
