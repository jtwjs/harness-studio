/** 막대에 쌓는 장치다. 화면에 적는 차례다. */
export const DEVICES = ["hook", "rule"] as const;

export type Device = (typeof DEVICES)[number];

export const DEVICE_WORDS: Record<Device, string> = {
  hook: "훅 막음",
  rule: "규칙 위반",
};

export const NO_RECORD = "기록 없음";
