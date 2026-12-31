interface SessionHeadProps {
  /** 세션을 모르면 때 대신 그 말이 온다. */
  name: string;
  place: string;
  blockCount: string;
}

export const SessionHead = ({ name, place, blockCount }: SessionHeadProps) => (
  <div className="flex min-h-8 items-center gap-2 border-b border-line px-3">
    <h4 className="shrink-0 text-label font-semibold text-ink">{name}</h4>
    <span title={place} className="min-w-0 truncate text-label text-ink-mute">
      {place}
    </span>
    <span className="ml-auto shrink-0 text-label">{blockCount}</span>
  </div>
);
