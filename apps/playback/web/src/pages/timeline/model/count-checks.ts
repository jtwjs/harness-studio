import type { Check, DayAction } from "@/shared/api";

export type CheckCount = { ran: number; blocked: number };

const countOutcomes = (checks: Check[]): CheckCount => ({
  ran: checks.length,
  blocked: checks.filter(({ outcome }) => outcome === "blocked").length,
});

/** `workKey`가 `null`이면 부른 행동을 못 찾은 확인까지 센다. */
export const countChecks = (
  {
    checks,
    actions,
  }: { checks: Check[]; actions: Pick<DayAction, "call" | "work">[] },
  workKey: string | null,
): CheckCount => {
  if (workKey === null) return countOutcomes(checks);

  const calls = new Set(
    actions.filter(({ work }) => work === workKey).map(({ call }) => call),
  );

  return countOutcomes(
    checks.filter(({ call }) => call !== null && calls.has(call)),
  );
};

export const countUnlinked = (checks: Check[]): CheckCount =>
  countOutcomes(checks.filter(({ call }) => call === null));
