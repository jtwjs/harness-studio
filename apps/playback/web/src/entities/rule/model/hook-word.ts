/** 기록에 훅의 이름이 없으면 빈 글자로 온다. */
export const hookWord = (hook: string) => (hook === "" ? "훅 모름" : hook);
