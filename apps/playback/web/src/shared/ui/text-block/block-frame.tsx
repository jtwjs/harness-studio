import type { ReactNode } from "react";

interface BlockFrameProps {
  /** 접힌 상자 안의 글처럼 여는 단추가 이름을 말하면 비운다. */
  label?: string;
  children: ReactNode;
}

export const BlockFrame = ({ label, children }: BlockFrameProps) => (
  <div
    data-block-frame
    className="flex flex-col gap-1 rounded-lg border border-line bg-canvas px-3 py-2 in-data-block-frame:border-0 in-data-block-frame:p-0"
  >
    {label && <span className="text-label text-ink-mute">{label}</span>}
    {children}
  </div>
);
