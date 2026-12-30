import { createContext, use } from "react";

interface ClosedNotice {
  /** 색인을 저장하지 못했다는 알림을 닫았다. */
  isProblemClosed: boolean;
  onProblemClose: () => void;
}

export const ClosedNoticeContext = createContext<ClosedNotice | null>(null);

export const useClosedNotice = (): ClosedNotice => {
  const closed = use(ClosedNoticeContext);
  if (!closed) throw new Error("ClosedNoticeProvider 안에서만 쓴다");

  return closed;
};
