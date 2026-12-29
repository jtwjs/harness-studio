const DAYS = [
  "11-30",
  ...Array.from(
    { length: 29 },
    (_, index) => `12-${String(index + 1).padStart(2, "0")}`,
  ),
];

/** 기록이 `values`의 길이만큼만 있으면 그 앞의 날은 기록이 없는 날이다. */
const trendOf = (values: number[]) => {
  const firstDay = DAYS.length - values.length;

  return DAYS.map((day, index) => {
    const value = values[index - firstDay] ?? null;

    return { value, title: `${day} 차단 ${value ?? "기록 없음"}` };
  });
};

export const TRENDS = {
  readBeforeEdit: trendOf([
    2, 3, 3, 4, 3, 1, 2, 0, 1, 3, 0, 3, 0, 3, 3, 3, 7, 0, 1, 0, 3, 1, 0, 3, 8,
    3, 0, 4, 0, 0,
  ]),
  nameGuard: trendOf([
    3, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 4, 5, 0, 1, 3, 3, 1, 0, 0, 1, 0, 1, 0,
    0, 0, 1, 2, 3,
  ]),
  longName: trendOf([
    77, 64, 78, 0, 63, 48, 0, 62, 63, 51, 60, 49, 0, 58, 0, 64, 54, 51, 58, 0,
    47, 0, 56, 0, 55, 67, 49, 0, 54, 56,
  ]),
  allZero: trendOf(DAYS.map(() => 0)),
  fromMiddle: trendOf([3, 0, 4, 0, 2, 3]),
};
