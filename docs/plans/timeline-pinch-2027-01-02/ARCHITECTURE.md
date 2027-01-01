# ARCHITECTURE: 타임라인 핀치의 글자와 속도

<!-- 설계서 지문: 맨 앞 글=176577ee · 스펙 카드=3a3b67f1 · 가설=b675186b · 열린 질문과 누가 정하나=bf9cc4f2 · 전체 구조=14ea9e81 · 고른 안과 버린 안=0cb062e3 · 기준선=c499ff29 · 추정 모음=270ec4c6 · 자세히=6025240d · 문제=21aca9ec · 맥락=118edd10 · 우리 칸=cbe43c57 · 목표와 비목표=adabc79f · 상황별 동작=7ea93ee9 · 테스트 계획=9f30e9ff · 대안 비교=b94f0aec · 상세 설계=1dd3c1fc -->

경로는 `apps/playback/web/src/pages/timeline/`를 뺀 것이다.

## 개요

화면 쪽 `pages/timeline` 안에서만 바꾼다. 서버 · 계약 · 다른 화면은 그대로다. (← 우리 칸)

## 계층 배치와 각 층의 책임

```mermaid
flowchart TD
  MB[ui/moving-board<br/>그림을 늘린다 · 바뀜] --> KS[model/use-kept-shapes<br/>표한 것을 되돌린다 · 새로 만듦]
  MB --> BD[model/use-board-drag<br/>핀치를 받는다]
  SB[ui의 글자와 표시<br/>data-keep-shape를 단다 · 바뀜] -. 속성 .-> KS
  AL[ui/action-lines<br/>묶은 선을 그린다 · 바뀜] --> BL[model/link-bundles<br/>선을 묶는다 · 새로 만듦]
  BD --> VW[lib/view-window · 바뀜]
  VW --> TS[lib/time-scale<br/>하루를 한 번 정렬한다 · 바뀜]
```

- `lib`: 때와 자리를 셈한다. 하루의 정렬과 접은 틈은 `createDayScale`을 부를 때 한 번 구한다 (← 상세 설계)
- `model`: 선을 묶는 셈과, 표한 것을 되돌리는 훅을 둔다 (← 검증 세션)
- `ui`: 부품은 제 폭을 지킬 요소에 속성과 중심점만 단다. 배수는 모른다 (← 맥락)

## 데이터 흐름

```mermaid
sequenceDiagram
  participant W as 핀치 사건
  participant D as use-board-drag
  participant V as view-window
  participant M as moving-board
  participant K as use-kept-shapes
  W->>D: 휠
  D->>V: 보이는 범위를 바꾼다
  V-->>D: 정렬해 둔 하루로 셈한다
  D->>M: 그림의 자리와 배수
  M->>K: 배수
  K->>M: 그리기 전에 표한 요소를 되돌린다
```

### 요청 하나 따라가기

배수 2로 벌린다. 그림은 `scaleX(2)`가 된다. 훅은 `data-keep-shape` 요소마다 `scale`에 `0.5 1`을 단다. 글자의 폭은 2 × 0.5 = 1배다. 멎으면 새로 그리고 배수는 1이 된다. 훅은 `scale`을 지운다. (← 상세 설계)

## 경계 · 의존 방향

`ui` → `model` → `lib` 한 방향이다. 부품은 훅을 모르고, 훅은 부품의 종류를 모른다. 둘은 속성 이름으로만 이어진다. (← 맥락)

## 상태 관리 규약

새 상태를 두지 않는다. 배수는 `useBoardDrag`가 내는 `picture.scaleX`에서만 온다. 되돌린 값은 DOM에 바로 쓴다. 행동이 수천 개인 날에 장면마다 다시 그리지 않으려는 것이고, `model/use-lit-work.ts`와 같은 방식이다. (← 검증 세션)

## 불변 규칙

- R-1: 핀치하는 동안은 그린 그림을 늘리고, 멎으면 새로 그린다 (← 우리 칸)
- R-2: 제 폭을 지킬 요소는 `data-keep-shape`로만 표한다. 부품마다 배수를 셈하지 않는다 (← 맥락)
- R-3: 배수가 1이면 되돌린 값을 지운다. `scale`을 남기지 않는다 (← 상황별 동작)
- R-4: 선 묶음 하나에는 한 작업의 선만 담고 `data-work`를 단다. 선을 그리는 것과 화살촉을 그리는 것 둘 다 단다 (← 상세 설계)
- R-5: 선과 화살촉의 자리를 바꾸지 않는다 (← 우리 칸)
- R-6: 속성 이름이나 꼴을 바꾸면 지휘에 바로 알린다. 다음 PR의 게이트 표시가 이 속성을 쓴다 (← 검증 세션)

## 코드 지도

| 파일                                                                                    | 이번에 하는 일                                                                                    | 출처        |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------- |
| `lib/time-scale.ts`                                                                     | `createTimeScale`을 `createDayScale`로 바꾼다. 하루를 한 번 정렬하고, 1분의 폭을 받는 함수를 준다 | ← 상세 설계 |
| `lib/view-window.ts`                                                                    | `createViewport`가 `createDayScale`을 한 번 부르고 `scaleOf`가 그것을 쓴다                        | ← 상세 설계 |
| `model/link-bundles.ts`                                                                 | 선을 작업과 단계의 짝으로 묶는다                                                                  | ← 상세 설계 |
| `ui/action-lines/action-lines.tsx`                                                      | 묶음마다 선 하나를 그리고, 그 위에 묶음마다 화살촉 하나를 그린다                                  | ← 상세 설계 |
| `model/use-kept-shapes.ts`                                                              | 표한 요소를 배수의 역수로 되돌린다                                                                | ← 상세 설계 |
| `ui/moving-board/moving-board.tsx`                                                      | 훅을 부른다                                                                                       | ← 상세 설계 |
| `ui/action-block` · `ui/block-mark` · `ui/made-mark` · `ui/day-seam` · `ui/stage-board` | 글자와 표시에 속성과 중심점을 단다                                                                | ← 상세 설계 |
| `docs/system/timeline.md`                                                               | 핀치의 불변량 줄과 코드 자리 표를 고친다                                                          | ← 검증 세션 |

## 상세 설계

```ts
// lib/time-scale.ts
createDayScale(options: { spans: TimeSpan[]; foldAfterMs: number; foldX: number }):
  (minuteX: number) => TimeScale

// model/link-bundles.ts
type LinkBundle = { id: string; work: string; lane: StageLane | null; line: string; arrow: string | null };
bundleLinks(links: BoardLink[]): LinkBundle[]

// model/use-kept-shapes.ts
useKeptShapes(options: { floorRef: RefObject<HTMLElement | null>; drawn: ReactNode; scaleX: number }): void
```

- `createDayScale`이 낸 함수는 지금의 `createTimeScale`과 같은 값을 낸다 (← 상세 설계)
- `bundleLinks`는 묶음의 차례를 처음 나온 선의 차례로 둔다. `line`과 `arrow`는 선마다의 글을 나온 차례로 잇는다. 화살촉이 하나도 없으면 `arrow`는 `null`이다 (← 검증 세션)
- 훅은 `floorRef` 안에서 `[data-keep-shape]`를 찾는다. 화면에 그리기 전에 해야 해서 `useLayoutEffect`를 쓴다. 그린 것이나 배수가 바뀔 때만 돈다 (← 상세 설계)
- 중심점은 부품이 정한다 (← 상세 설계)

| 요소                       | 중심점               |
| -------------------------- | -------------------- |
| 네모의 글자(아이콘과 이름) | 왼쪽                 |
| 네모의 아이콘만 있는 것    | 가운데               |
| 막힘 표시                  | 첫 동그라미의 가운데 |
| 커밋과 PR의 표시           | 가운데               |
| 이어진 날의 글             | 가운데               |
| 지시 깃발 · 「도는 중」    | 왼쪽                 |

## 공통 관심사

- 보안 · 개인정보: 새로 읽거나 보내는 값이 없다 (← 상세 설계)
- 비용: 되돌리기에 장면마다 약 13ms가 든다 (← 고른 안과 버린 안)

## 기술 결정

ADR의 문턱(되돌리기 비싸다)을 넘지 않아 여기에 적는다. PR 하나를 되돌리면 원래대로 돌아간다. (← 상세 설계)

- 핀치하는 동안 그리는 법: 그린 그림을 늘리고 표한 것만 되돌린다. 캔버스는 더 빠르지만 그리는 코드가 두 벌이 되고 핀치의 시작과 끝에 그림이 바뀐다. 상속되는 CSS 변수로 되돌리면 스타일 계산이 장면마다 약 100ms라 요소마다 `scale`을 쓴다. 주체: 지휘(트랙 추천 수용) (← 고른 안과 버린 안)
- 행동을 잇는 선을 그리는 법: 작업과 단계마다 하나로 묶는다. 선마다 그리면 많은 날의 벌리기에서 장면마다 드는 일이 세 배쯤이다. 주체: 지휘(트랙 추천 수용) (← 고른 안과 버린 안)
- 눈금을 셈하는 법: 정렬과 접은 틈 찾기를 하루에 한 번만 한다. 장면마다 약 23ms를 줄인다. 주체: 지휘(트랙 추천 수용) (← 고른 안과 버린 안)
- 속성 이름 `data-keep-shape` · 화살촉을 모든 선 위에 그리는 차례: 주체 트랙 (← 맥락)

## 테스트 전략

- 단위: `lib/time-scale.test.ts`는 같은 값을 내는지, `model/link-bundles.test.ts`는 선이 빠지거나 섞이지 않는지 본다 (← 테스트 계획)
- 화면: `app/app.timeline-pinch.test.tsx`가 AC-1 ~ AC-4를, 타임라인 화면 테스트가 AC-5를 본다. 시험 환경은 배치를 하지 않아 폭은 배수의 곱으로 본다 (← 검증 세션)
- 브라우저: 실제 기록으로 AC-6 · AC-7 · AC-8과 실제 폭을 잰다 (← 테스트 계획)

## 배포와 롤백

배포 순서가 없다. PR 하나를 되돌리면 된다. 저장하는 값과 주소의 꼴이 바뀌지 않는다. (← 상세 설계)
