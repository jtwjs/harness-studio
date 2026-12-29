import { readFileSync } from "node:fs";

const VERSION_FILE = new URL("../../../.bun-version", import.meta.url);

export const readRequiredBun = () => readFileSync(VERSION_FILE, "utf8").trim();

/** 낮지 않으면 `null`이다. */
export const describeOldBun = ({
  current,
  required,
}: {
  current: string;
  required: string;
}): string | null =>
  Bun.semver.order(current, required) < 0
    ? `지금 Bun(${current})은 파일을 읽다가 멈출 수 있어 서버를 켜지 않는다. 필요한 판: ${required} 이상. 올리는 명령: bun upgrade`
    : null;
