import type { DayAction, DayResponse } from "@/shared/api";

import { checkLines } from "../../model/check-words";

const TITLE = "부른 게이트 (추정)";

interface ActionChecksProps {
  day: DayResponse;
  action: DayAction;
}

export const ActionChecks = ({ day, action }: ActionChecksProps) => {
  const lines = checkLines(day.checks, action.call);
  if (lines.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 border-t border-line pt-2">
      <h3 className="flex h-7 items-center text-heading text-ink">{TITLE}</h3>
      <ol aria-label={TITLE} className="flex flex-col gap-2">
        {lines.map(({ id, clock, title, reason }) => (
          <li key={id} className="flex gap-2 text-label">
            <span className="shrink-0 font-mono text-value-small font-semibold text-ink">
              {clock}
            </span>
            <div className="min-w-0 wrap-anywhere">
              <p className="font-semibold text-ink">{title}</p>
              {reason !== null && <p>{reason}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
