/** 바닥의 DOM id다. 상세 칸을 닫을 때 초점이 돌아갈 자리를 찾는다. */
export const FLOOR_ID = "timeline-floor";

/** 네모의 DOM id다. 바닥이 지금 행동을 가리킨다. */
export const blockId = (call: string) => `action-${call}`;
