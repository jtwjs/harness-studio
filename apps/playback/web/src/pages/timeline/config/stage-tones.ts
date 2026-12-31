/** 네모와 단계 칸의 색이다. `run`은 돈 시간, `soft`는 다음 행동까지다. */
export type StageTone = {
  soft: string;
  run: string;
  onRun: string;
  edge: string;
  /** 6px보다 좁은 네모의 색이다. */
  narrow: string;
  /** 흐릴 때만 걸린다. `soft` · `run` · `narrow`의 뒤에 둔다. */
  dimSoft: string;
  dimRun: string;
  link: string;
  dot: string;
};

export const STAGE_TONES = {
  design: {
    soft: "bg-stage-design-soft",
    run: "bg-stage-design",
    onRun: "text-on-stage-design",
    edge: "border-stage-design-edge",
    narrow: "bg-stage-design",
    dimSoft: "dim:bg-stage-design-dim",
    dimRun: "dim:bg-stage-design-dim-run",
    link: "stroke-stage-design-edge",
    dot: "border-stage-design-edge bg-stage-design",
  },
  plan: {
    soft: "bg-stage-plan-soft",
    run: "bg-stage-plan",
    onRun: "text-on-stage-plan",
    edge: "border-stage-plan",
    narrow: "bg-stage-plan",
    dimSoft: "dim:bg-stage-plan-dim",
    dimRun: "dim:bg-stage-plan-dim-run",
    link: "stroke-stage-plan",
    dot: "border-stage-plan-edge bg-stage-plan",
  },
  implement: {
    soft: "bg-stage-build-soft",
    run: "bg-stage-build",
    onRun: "text-on-stage-build",
    edge: "border-stage-build-edge",
    narrow: "bg-stage-build",
    dimSoft: "dim:bg-stage-build-dim",
    dimRun: "dim:bg-stage-build-dim-run",
    link: "stroke-stage-build-edge",
    dot: "border-stage-build-edge bg-stage-build",
  },
  review: {
    soft: "bg-stage-review-soft",
    run: "bg-stage-review",
    onRun: "text-on-stage-review",
    edge: "border-stage-review",
    narrow: "bg-stage-review",
    dimSoft: "dim:bg-stage-review-dim",
    dimRun: "dim:bg-stage-review-dim-run",
    link: "stroke-stage-review",
    dot: "border-stage-review-edge bg-stage-review",
  },
  retro: {
    soft: "bg-stage-reflect-soft",
    run: "bg-stage-reflect",
    onRun: "text-on-stage-reflect",
    edge: "border-stage-reflect-edge",
    narrow: "bg-stage-reflect",
    dimSoft: "dim:bg-stage-reflect-dim",
    dimRun: "dim:bg-stage-reflect-dim-run",
    link: "stroke-stage-reflect-edge",
    dot: "border-stage-reflect-edge bg-stage-reflect",
  },
  "wrap-up": {
    soft: "bg-stage-wrap-soft",
    run: "bg-stage-wrap",
    onRun: "text-on-stage-wrap",
    edge: "border-stage-wrap",
    narrow: "bg-stage-wrap",
    dimSoft: "dim:bg-stage-wrap-dim",
    dimRun: "dim:bg-stage-wrap-dim-run",
    link: "stroke-stage-wrap",
    dot: "border-stage-wrap-edge bg-stage-wrap",
  },
  unknown: {
    soft: "bg-stage-unknown",
    run: "bg-line-strong",
    onRun: "text-ink",
    edge: "border-line-control",
    narrow: "bg-line-control",
    dimSoft: "dim:bg-stage-unknown-dim",
    dimRun: "dim:bg-stage-unknown-dim-run",
    link: "stroke-line-control",
    dot: "border-line-control bg-stage-unknown",
  },
} satisfies Record<string, StageTone>;

/** 단계를 적기 전의 날에 네모가 쓰는 색이다. */
export const UNRECORDED_TONE: StageTone = {
  ...STAGE_TONES.unknown,
  soft: "bg-base-none",
  run: "bg-ink-faint",
  onRun: "text-on-rail-on",
  narrow: "bg-ink-faint",
};
