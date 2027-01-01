/** 규칙 파일에 적힌 글이다. 마크다운도 글자 그대로 보인다. */
export const RuleText = ({ children }: { children: string }) => (
  <p className="text-body wrap-anywhere whitespace-pre-wrap text-ink">
    {children}
  </p>
);
