import { LegendEntry } from "../legend-entry";

const ROOMY = "hidden @named-counts:flex";

export const BoardLegend = () => (
  <div className="hidden shrink-0 items-center gap-6 text-label whitespace-nowrap text-ink-body @one-row:flex">
    <LegendEntry kind="length" />
    <LegendEntry kind="again" className={ROOMY} />
    <LegendEntry kind="check-blocked" className={ROOMY} />
    <LegendEntry kind="check-passed" className={ROOMY} />
    <LegendEntry kind="commit" className={ROOMY} />
    <LegendEntry kind="merged" className={ROOMY} />
  </div>
);
