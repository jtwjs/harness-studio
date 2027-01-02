/** 0부터 1까지다. 판정된 뒤에 지운 규칙이 있으면 `part`가 `whole`보다 클 수 있다. */
export const shareOf = (part: number, whole: number): number =>
  whole === 0 ? 0 : Math.min(part / whole, 1);
