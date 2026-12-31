import { useState } from "react";

import type { StatusResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";
import { Disclosure } from "@/shared/ui/disclosure";

const TITLE = "목록에 넣지 않은 훅";

interface OffListHooksProps {
  hooks: StatusResponse["offListHooks"];
}

export const OffListHooks = ({ hooks }: OffListHooksProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
      <Disclosure aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <span>{TITLE}</span>
        <span className="font-mono text-value-small">
          {formatCount(hooks.length)}
        </span>
      </Disclosure>
      {isOpen && (
        <ul aria-label={TITLE} className="border-t border-line px-4 py-2">
          {hooks.map(({ name, lines, inTable }) => (
            <li
              key={name}
              className="flex min-h-7 flex-wrap items-center gap-x-3 text-label text-ink-mute"
            >
              <span className="min-w-0 font-mono text-value break-all text-ink">
                {name}
              </span>
              <span>{`${formatCount(lines)}줄`}</span>
              {!inTable && <span>표에 없는 이름</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
