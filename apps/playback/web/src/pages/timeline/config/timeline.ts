/** 다음 행동을 기다린 시간을 자르는 때이고, 이보다 긴 틈을 접는다. */
export const IDLE_LIMIT_MS = 5 * 60_000;

/** 주소에 때나 고른 행동만 있고 길이가 없을 때와 모든 작업을 처음 열 때 보이는 길이다. */
export const DEFAULT_LENGTH_MS = 5 * 60_000;

export const FOLD_X = 12;

/** 작은 지도에서 접은 틈 하나의 폭이다. */
export const MAP_FOLD_X = 4;

/** 1440 창의 바닥 폭이다. 이보다 좁으면 1분의 폭을 지키고 `DEFAULT_LENGTH_MS`를 줄인다. */
export const FULL_FLOOR_X = 1230;

/** 앞이나 뒤의 날로 이어지는 칸의 폭이다. */
export const SEAM_X = 104;

/** 「도는 중」과 그 앞의 점선까지의 폭이다. */
export const RUNNING_TEXT_X = 56;

/** 때에 맞출 때 끝에 비우는 폭이다. 끝의 표시가 잘리지 않는다. */
export const FIT_EDGE_X = 12;

/** 바닥의 양옆에 미리 그려 두는 폭이다. 단위는 바닥의 폭이다. */
export const DRAWN_SIDE_VIEWS = 1;

/** 주소의 `work`가 이 값이면 모든 작업을 고른 것이다. */
export const ALL_WORKS = "all";

/** 바닥의 DOM id다. 상세 칸을 닫을 때 초점이 돌아갈 자리를 찾는다. */
export const FLOOR_ID = "timeline-floor";

export const FOLDED_LINES = 3;
