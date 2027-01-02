import { CircleAlert } from "lucide-react";

import { NONE_WORDS } from "../../config/none-words";

export const UnreadMark = () => (
  <span className="flex items-center gap-1.5 text-label font-medium whitespace-nowrap text-ink-body">
    <CircleAlert aria-hidden className="size-3.5 shrink-0 text-state-blocked" />
    {NONE_WORDS.unreadable}
  </span>
);
