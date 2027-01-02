import { RequestError } from "@/shared/api";

const SERVER_REASONS = {
  "not-found": "서버가 그런 기록이 없다고 답했어요.",
  "bad-request": "서버가 요청의 꼴이 틀렸다고 답했어요.",
  "forbidden-origin": "서버가 이 주소에서 온 요청을 받지 않아요.",
  unreadable: "서버가 기록을 읽지 못했어요.",
  "projects-unreadable": "추가한 프로젝트의 목록 파일을 읽지 못했어요.",
  "projects-unsaved": "목록 파일에 쓰지 못했어요.",
};

export const isServerSilent = (error: Error): boolean =>
  error instanceof RequestError && error.failure.kind === "no-answer";

const isServerError = (error: Error, key: keyof typeof SERVER_REASONS) =>
  error instanceof RequestError &&
  error.failure.kind === "server-error" &&
  error.failure.key === key;

export const isListFileUnsaved = (error: Error): boolean =>
  isServerError(error, "projects-unsaved");

export const isListFileUnreadable = (error: Error): boolean =>
  isServerError(error, "projects-unreadable");

/** 세션 기록의 폴더를 읽지 못했다. */
export const isRecordUnreadable = (error: Error): boolean =>
  isServerError(error, "unreadable");

/** `listFile`은 추가한 프로젝트를 적는 파일의 자리다. 아직 모르면 `undefined`다. */
export const unreadableListWords = (listFile: string | undefined): string =>
  [SERVER_REASONS["projects-unreadable"], listFile].filter(Boolean).join(" ");

export const failureReason = (error: Error): string => {
  if (!(error instanceof RequestError)) {
    return "화면을 그리다 오류가 났어요.";
  }

  const { failure } = error;
  if (failure.kind === "server-error") return SERVER_REASONS[failure.key];

  return failure.kind === "no-answer"
    ? "서버가 답하지 않아요. apps/playback/server에서 bun run start로 서버를 켠 뒤 다시 시도해 주세요."
    : "서버와 화면의 버전이 달라요. 서버를 다시 켠 뒤 다시 시도해 주세요.";
};
