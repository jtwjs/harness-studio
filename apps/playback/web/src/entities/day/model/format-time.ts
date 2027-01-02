const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

const twoDigits = (value: number) => String(value).padStart(2, "0");

export const formatClock = (atMs: number): string => {
  const at = new Date(atMs);

  return `${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}`;
};

export const formatClockSeconds = (atMs: number): string =>
  `${formatClock(atMs)}:${twoDigits(new Date(atMs).getSeconds())}`;

/** 이 컴퓨터의 시간대로 `YYYY-MM-DD`다. */
export const dayAt = (atMs: number): string => {
  const at = new Date(atMs);

  return [
    at.getFullYear(),
    twoDigits(at.getMonth() + 1),
    twoDigits(at.getDate()),
  ].join("-");
};

export const formatMoment = (atMs: number): string =>
  `${dayAt(atMs).slice(5)} ${formatClock(atMs)}`;

/** `day`는 `YYYY-MM-DD`다. */
export const formatMonthDay = (day: string): string => {
  const [, month, date] = day.split("-").map(Number);

  return `${month}월 ${date}일`;
};

export const formatLength = (ms: number): string => {
  if (ms < SECOND_MS) return "1초 미만";
  if (ms < MINUTE_MS) return `${Math.floor(ms / SECOND_MS)}초`;
  if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)}분`;

  const hours = Math.floor(ms / HOUR_MS);
  const minutes = Math.floor((ms % HOUR_MS) / MINUTE_MS);

  return minutes === 0 ? `${hours}시간` : `${hours}시간 ${minutes}분`;
};
