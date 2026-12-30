import { useState } from "react";

interface CurrentActionOptions {
  /** 고른 행동이다. */
  selectedCall: string | undefined;
  workKey: string | null;
}

/** 마지막에 화살표로 갔거나 고른 행동이다. 상세를 닫아도 남고, 고른 작업이 바뀌면 `null`이다. */
export const useCurrentAction = ({
  selectedCall,
  workKey,
}: CurrentActionOptions) => {
  const [seen, setSeen] = useState({ selectedCall, workKey });
  const [heldCall, setHeldCall] = useState(selectedCall ?? null);

  if (seen.selectedCall !== selectedCall || seen.workKey !== workKey) {
    setSeen({ selectedCall, workKey });
    if (seen.workKey !== workKey) setHeldCall(null);
    if (selectedCall !== undefined && seen.selectedCall !== selectedCall) {
      setHeldCall(selectedCall);
    }
  }

  return { heldCall, holdAction: setHeldCall };
};
