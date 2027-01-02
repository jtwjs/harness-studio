import { describe, expect, it } from "bun:test";
import { gitHubRepoOf } from "./github-repo.ts";

describe("GitHub 주소의 레포", () => {
  it.each([
    ["https://github.com/sample/repo.git", "sample/repo"],
    ["https://github.com/sample/repo", "sample/repo"],
    ["https://someone@github.com/sample/repo.git", "sample/repo"],
    ["git@github.com:sample/repo.git", "sample/repo"],
    ["ssh://git@github.com/sample/repo.git", "sample/repo"],
    ["https://github.com/sample/repo/pull/12", "sample/repo"],
    ["git@github.com:Sample/Repo.js.git", "sample/repo.js"],
    ["https://github.com/sample", null],
    ["https://example.com/sample/repo.git", null],
    ["https://example.com/github.com/sample/repo", null],
    ["git@notgithub.com:sample/repo.git", null],
    ["/work/github.com/sample/repo", null],
  ])("%s → %p", (url, repo) => {
    expect(gitHubRepoOf(url)).toBe(repo);
  });
});
