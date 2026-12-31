import { type ReactNode, useState } from "react";

import { ClosedNoticeContext } from "../../model/closed-notice";

/** 화면을 새로 열 때까지 닫은 알림을 기억한다. 주소가 바뀌어도 남도록 라우트의 뿌리에 둔다. */
export const ClosedNoticeProvider = ({ children }: { children: ReactNode }) => {
  const [isProblemClosed, setIsProblemClosed] = useState(false);

  return (
    <ClosedNoticeContext
      value={{
        isProblemClosed,
        onProblemClose: () => setIsProblemClosed(true),
      }}
    >
      {children}
    </ClosedNoticeContext>
  );
};
