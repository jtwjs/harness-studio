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

interface BodyFrameProps {
  look: NonNullable<VariantProps<typeof boxStyle>["look"]>;
  children: ReactNode;
}

/** `BodyGuide`와 그것을 기다리는 뼈대가 같은 자리에 서게 하는 상자다. */
export const BodyFrame = ({ look, children }: BodyFrameProps) => (
  <div className="flex justify-center py-8">
    <div className={boxStyle({ look })}>{children}</div>
  </div>
);
