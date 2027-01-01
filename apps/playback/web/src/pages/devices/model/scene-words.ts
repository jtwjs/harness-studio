import type { Scene, SceneSourceResponse } from "@/shared/api";
import { RequestError } from "@/shared/api";
import { failureReason } from "@/widgets/app-shell";

export const sceneWorkName = ({ work }: Pick<Scene, "work">): string =>
  work?.name ?? "작업 모름";

type NoNext = Extract<SceneSourceResponse["next"], { none: unknown }>["none"];

export const NO_NEXT_WORDS: Record<NoNext, string> = {
  none: "막힌 뒤에 한 행동이 기록에 없다",
  running: "막힌 뒤에 한 행동이 아직 없다",
  "user-interrupted": "막힌 뒤에 사용자가 먼저 말했다",
};

const isNotFound = (error: Error) =>
  error instanceof RequestError &&
  error.failure.kind === "server-error" &&
  error.failure.key === "not-found";

export const sourceFailure = (error: Error) =>
  isNotFound(error)
    ? { title: "세션 기록에서 원문을 찾지 못했다" }
    : { title: "원문을 받지 못했다", reason: failureReason(error) };
