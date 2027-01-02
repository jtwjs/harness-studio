import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

const boxStyle = cva("flex w-full flex-col break-keep", {
  variants: {
    look: {
      card: "max-w-130 gap-4 rounded-xl border border-line-strong bg-surface px-5 py-4",
      plain: "max-w-110 gap-3",
    },
  },
});

interface BodyGuideProps {
  look: NonNullable<VariantProps<typeof boxStyle>["look"]>;
  title: string;
  text: string;
  children: ReactNode;
}

/** 연 프로젝트가 없을 때 본문에서 할 일을 알린다. */
export const BodyGuide = ({ look, title, text, children }: BodyGuideProps) => (
  <div className="flex justify-center py-8">
    <div className={boxStyle({ look })}>
      <div className="flex flex-col gap-1">
        <h2 className="text-title text-ink">{title}</h2>
        <p className="text-body wrap-anywhere">{text}</p>
      </div>
      {children}
    </div>
  </div>
);
