const GITHUB_URL =
  /^(?:(?:https?|ssh|git):\/\/(?:[^/@]*@)?github\.com(?::\d+)?\/|(?:[^/@:]*@)?github\.com:)([^/\s]+\/[^/\s]+?)(?:\.git)?(?:\/|$)/i;

/** 소문자로 쓴 `owner/name`이다. GitHub의 주소가 아니면 `null`이다. */
export const gitHubRepoOf = (url: string): string | null =>
  GITHUB_URL.exec(url)?.[1]?.toLowerCase() ?? null;

/** 다른 레포의 같은 번호와 섞이지 않는 「레포#번호」다. */
export const pullRequestKey = (repo: string, number: number) =>
  `${repo}#${number}`;
