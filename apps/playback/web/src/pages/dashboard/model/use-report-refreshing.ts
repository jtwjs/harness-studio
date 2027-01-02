import { useEffectEvent, useLayoutEffect } from "react";

interface ReportRefreshingOptions {
  isRefreshing: boolean;
  /** 사라질 때는 `false`로 부른다. */
  onRefreshingChange: (isRefreshing: boolean) => void;
}

/** 화면을 그리기 전에 알린다. 그린 뒤에 알리면 듣는 쪽이 옛 값으로 한 번 그려진다. */
export const useReportRefreshing = ({
  isRefreshing,
  onRefreshingChange,
}: ReportRefreshingOptions) => {
  const report = useEffectEvent(onRefreshingChange);

  useLayoutEffect(() => {
    report(isRefreshing);

    return () => report(false);
  }, [isRefreshing]);
};
