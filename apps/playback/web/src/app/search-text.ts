/** 라우터의 기본값은 숫자처럼 생긴 글자를 수로 바꿔, 작업이나 행동의 번호가 달라질 수 있다. */
export const parseSearch = (text: string): Record<string, string> =>
  Object.fromEntries(new URLSearchParams(text));

export const stringifySearch = (search: Record<string, unknown>): string => {
  const params = new URLSearchParams(
    Object.entries(search).flatMap(([name, value]) =>
      typeof value === "string" || typeof value === "number"
        ? [[name, String(value)]]
        : [],
    ),
  );

  return params.size === 0 ? "" : `?${params}`;
};
