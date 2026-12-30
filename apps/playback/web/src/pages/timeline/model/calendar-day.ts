const DAY_MS = 24 * 60 * 60_000;

/** `day`는 `YYYY-MM-DD`다. */
export const shiftDay = (day: string, days: number): string =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

export const shortDay = (day: string): string => day.slice(5);
