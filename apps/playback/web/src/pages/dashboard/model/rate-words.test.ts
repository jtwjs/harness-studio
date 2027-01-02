import { describe, expect, it } from "vitest";

import { rateWords } from "./rate-words";

describe("규칙 준수율의 글", () => {
  it.each([
    { kept: 390, violated: 22, words: { rate: "95%", counts: "390 / 412" } },
    {
      kept: 1130,
      violated: 74,
      words: { rate: "94%", counts: "1,130 / 1,204" },
    },
    { kept: 4, violated: 1, words: { rate: "80%", counts: "4 / 5" } },
    { kept: 300, violated: 1, words: { rate: "99%", counts: "300 / 301" } },
    { kept: 300, violated: 0, words: { rate: "100%", counts: "300 / 300" } },
    { kept: 3, violated: 1, words: { rate: "3/4", counts: null } },
  ])("지킴 $kept · 위반 $violated", ({ kept, violated, words }) => {
    expect(rateWords({ kept, violated })).toEqual(words);
  });
});
