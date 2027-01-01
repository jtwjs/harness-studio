import type { BoardCheck } from "../../model/board-checks";

interface CheckSignProps {
  shape: BoardCheck["shape"];
}

/** 24px 칸의 가운데에 그린 게이트의 표시다. */
export const CheckSign = ({ shape }: CheckSignProps) => (
  <svg
    aria-hidden
    width={24}
    height={24}
    shapeRendering="crispEdges"
    className="block shrink-0"
  >
    {shape === "blocked" ? (
      <>
        <rect x={3.5} y={3.5} width={17} height={17} className="fill-surface" />
        <rect
          x={6}
          y={6}
          width={12}
          height={12}
          className="fill-device-gate stroke-ink dim:fill-device-gate-dim dim:stroke-ink-faint"
        />
      </>
    ) : (
      <rect
        x={8.5}
        y={8.5}
        width={7}
        height={7}
        strokeDasharray={shape === "skipped" ? "2 1.5" : undefined}
        className={
          shape === "skipped"
            ? "fill-surface stroke-ink-faint dim:stroke-line-strong"
            : "fill-surface stroke-ink dim:stroke-ink-faint"
        }
      />
    )}
  </svg>
);
