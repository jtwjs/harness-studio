import type { ComponentProps } from "react";

import { BodyFrame } from "./body-frame";

interface BodyGuideProps extends ComponentProps<typeof BodyFrame> {
  title: string;
  text: string;
}

/** 연 프로젝트가 없을 때 본문에서 할 일을 알린다. */
export const BodyGuide = ({ look, title, text, children }: BodyGuideProps) => (
  <BodyFrame look={look}>
    <div className="flex flex-col gap-1">
      <h2 className="text-title text-ink">{title}</h2>
      <p className="text-body wrap-anywhere">{text}</p>
    </div>
    {children}
  </BodyFrame>
);
