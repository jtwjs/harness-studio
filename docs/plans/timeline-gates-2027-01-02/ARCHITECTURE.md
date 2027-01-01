# ARCHITECTURE: 타임라인의 게이트 표시

<!-- 설계서 지문: 맨 앞 글=15adae0e · 스펙 카드=69fc051f · 가설=34b71a63 · 열린 질문과 누가 정하나=4c592bf1 · 전체 구조=a64c0cad · 고른 안과 버린 안=2028ee41 · 기준선=f43ad26d · 추정 모음=f87c4bf9 · 자세히=6025240d · 문제=e8c826f6 · 맥락=03bcf94b · 우리 칸=026ddbba · 목표와 비목표=ad88c669 · 상황별 동작=848af096 · 테스트 계획=02334949 · 대안 비교=b94f0aec · 상세 설계=a6fd94ac -->

## 개요

서버가 버리던 게이트 줄을 읽어 부른 행동에 잇고, 하루의 답에 「확인」으로 싣는다. 화면은 그 행동의 위에 표시를 둔다. 새 층은 없다. (← 전체 구조)

## 계층 배치와 각 층의 책임

```mermaid
flowchart TD
  subgraph 서버
    S1["sources · 게이트 줄과 백그라운드를 읽는다 ★"] --> S2["model/checks · 부른 행동을 찾는다 ★"]
    S2 --> S3["model/day · 하루의 답에 싣는다 ★"]
  end
  S3 --> K["계약 · DayResponse.checks ★"]
  subgraph 화면
    K --> W1["pages/timeline/model · 세고 글을 정한다 ★"]
    L["pages/timeline/lib · 자리를 정한다 ★"] --> W1
    W1 --> W2["pages/timeline/ui · 표시와 수를 그린다 ★"]
  end
```

★는 이번에 바뀌는 칸이다.

- `sources`: 기록의 꼴을 여기서 끝낸다. 안쪽은 칸의 차례와 알림 글의 꼴을 모른다 (← 상세 설계)
- 서버의 `model`: 어느 행동이 게이트를 불렀는지 정한다. 파일을 읽지 않는다 (← 상세 설계)
- 화면의 `model`과 `lib`: 받은 확인을 세고 자리를 정한다. 부른 행동을 다시 찾지 않는다 (← 상세 설계)
- 화면의 `ui`: 받은 자리와 글을 그린다 (← 검증 세션)

## 데이터 흐름

```mermaid
flowchart LR
  T[훅 기록의 게이트 줄] --> A["readHookLog ★"]
  J[세션 기록의 결과와 끝 알림] --> B["색인 ★"]
  A --> C["linkChecks ★"]
  B --> C
  C --> D["하루의 답 checks ★"]
  D --> E["countChecks · placeBoardChecks ★"]
  E --> F["표시 · 왼쪽 칸 · 바닥 위의 수 · 상세 ★"]
```

## 요청 하나 따라가기

막힌 테스트 실행 하나가 거치는 길이다. (← 전체 구조)

1. 에이전트가 셸로 게이트를 돌린다. 하네스가 끝난 때 · 이름 · 결과 · 걸린 시간 · 까닭 · 세션을 훅 기록에 한 줄 남긴다. 부른 번호는 비어 있다
2. 화면이 하루의 답을 부른다. `readHookLog`가 그 줄을 `gateLines`에 담는다
3. `linkChecks`가 끝난 때에서 걸린 시간을 빼 시작한 때를 구하고, 같은 세션의 셸 행동에서 부른 행동을 찾는다
4. `buildDay`가 `checks`에 싣는다
5. 화면의 `placeBoardChecks`가 부른 행동의 줄과 시작한 때로 표시의 자리를 정한다. 훅 막힘과 겹치면 아래로 내린다
6. 표시를 누르면 지금 훅 막힘과 같이 그 행동의 상세가 열린다

## 경계 · 의존 방향

- 서버는 `sources` → `model` 한쪽이다. `model/checks.ts`는 `sources`의 타입과 셸 도구의 이름만 가져온다 (← 검증 세션)
- 화면은 `ui` → `model` → `lib` · `config`다. `lib/check-places.ts`는 게이트 · 작업 · 단계를 모르고 자리만 받는다 (← 검증 세션)
- 화면의 타입은 `shared/api`가 다시 내보낸 이름으로 쓴다 (← 검증 세션)

## 상태 관리 규약

새 상태가 없다. 자리와 수는 하루의 답에서 그릴 때마다 셈한다. 고른 행동은 지금처럼 주소에 있다. (← 검증 세션)

## 불변 규칙

- R-1: 부른 행동은 서버만 정한다. 화면은 `call`로 행동을 찾아 그 작업과 단계를 쓴다 (← 상세 설계)
- R-2: 게이트 줄은 훅의 줄과 섞지 않는다. `HookLog.lines` · 훅 막음의 수 · 또 막힘 · 어긋난 작업은 이 PR 앞과 같다 (← 상세 설계)
- R-3: 훅 막힘의 자리는 게이트 때문에 바뀌지 않는다. 누르는 칸이 겹치면 가까운 표시가 받는다. 자리는 훅 막힘 → 게이트 막힘 → 통과 · 건너뜀 · 오류의 차례로 정한다 (← 상세 설계)
- R-4: 막힘의 표시는 어느 확대에서나 모두 그린다. 묶인 것은 수로 보인다 (← 기준선)
- R-5: 명령 원문과 알림 줄의 글을 색인과 하루의 답에 담지 않는다. 담는 것은 부른 번호와 때, 백그라운드였는지다 (← 상세 설계)
- R-6: `call`이 있는 확인은 그 행동이 같은 답의 `actions`에 꼭 있다 (← 검증 세션)
- R-7: 게이트의 기록이 없는 하루는 `checks`가 빈 배열이고, 바닥과 왼쪽 칸이 이 PR 앞과 같다. 「막힘」이 「훅 막힘」으로 바뀐 글은 뺀다 (← 상황별 동작)
- R-8: 세션 기록에서 추리는 값을 바꾸면 `READER_VERSION`을 올린다 (← 맥락)

## 코드 지도

서버(`apps/playback/server/src/`): (← 검증 세션)

| 파일                             | 이번에 하는 일                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| `contract.ts`                    | `Check`와 `DayResponse.checks`를 더한다                                               |
| `sources/hook-log.ts`            | 게이트 줄을 `gateLines`로 낸다                                                        |
| `sources/session-log.ts`         | 결과에 `background`를, 끝 알림에 `background-end`를 더한다. `READER_VERSION`을 올린다 |
| `sources/session-index-store.ts` | 위 두 값을 담을 칸 하나를 더하고 읽고 쓴다                                            |
| `model/checks.ts`                | 새 파일. `linkChecks`                                                                 |
| `model/day.ts`                   | `checks`를 싣는다                                                                     |
| `day-routes.ts`                  | `readDay`가 `gateLines`를 넘긴다                                                      |

화면(`apps/playback/web/src/`): (← 검증 세션)

| 파일                                                                                            | 이번에 하는 일                           |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `shared/api/contract.ts` · `index.ts` · `schemas.ts`                                            | `Check`를 다시 내보내고 받을 때 검사한다 |
| `entities/day/api/day.msw.ts`                                                                   | 지어낸 하루에 `checks: []`를 더한다      |
| `pages/timeline/config/check-words.ts`                                                          | 새 파일. 이름 · 결과 · 까닭의 낱말       |
| `pages/timeline/model/check-words.ts`                                                           | 새 파일. 확인 하나와 묶음의 글           |
| `pages/timeline/model/count-checks.ts`                                                          | 새 파일. 하루 · 작업 · 단계의 수         |
| `pages/timeline/model/stage-lanes.ts`                                                           | 단계마다의 수에 게이트를 더한다          |
| `pages/timeline/lib/lane-stack.ts` · `model/day-board.ts`                                       | 글의 줄 수로 칸을 높인다                 |
| `pages/timeline/ui/stage-lanes` · `ui/device-counts`                                            | 수를 보인다                              |
| `pages/timeline/lib/check-places.ts`                                                            | 새 파일. 겹침 · 묶기 · 양보              |
| `pages/timeline/model/board-checks.ts`                                                          | 새 파일. 확인을 표시로 바꾼다            |
| `pages/timeline/model/board-scene.ts` · `model/side-texts.ts`                                   | 표시를 장면에 넣고 옆의 글을 맞춘다      |
| `pages/timeline/ui/check-mark`                                                                  | 새 폴더. 표시 하나                       |
| `pages/timeline/ui/stage-board`                                                                 | 표시를 그리고 넓은 화면인지 넘긴다       |
| `pages/timeline/ui/action-checks`                                                               | 새 폴더. 상세에서 부른 게이트의 목록     |
| `pages/timeline/ui/action-detail`                                                               | 그 목록을 넣는다                         |
| `pages/timeline/model/block-chain.ts` · `ui/block-chain`                                        | `hookNames`를 model로 옮긴다             |
| `pages/timeline/config/legend.ts` · `ui/legend-entry` · `ui/board-legend` · `ui/timeline-shell` | 읽는 법을 더하고 틀려진 안내를 고친다    |

문서: `docs/system/timeline.md` 2 ~ 7절, `docs/system/glossary.md`, `.claude/design/DESIGN.md` 「막힘의 표시」(통과와 건너뜀의 모양). (← 목표와 비목표)

## 상세 설계

### 계약

```ts
/** 다음으로 넘어가도 되는지 검사한 기록 하나다. */
export type Check = {
  source: "gate";
  /** 기록의 글자 그대로다. */
  name: string;
  outcome: "passed" | "blocked" | "skipped" | "error";
  /** 기록의 낱말 그대로다. 비었으면 `null`이다. */
  reason: string | null;
  /** 시작한 때다. 시간대가 붙은 ISO 글자다. */
  at: string;
  /** 부른 행동이다. 때로 찾아 추정이고, 찾지 못했으면 `null`이다. 있으면 `actions`에 있다. */
  call: string | null;
};
// DayResponse에 더한다
/** 시작한 때의 차례다. */
checks: Check[];
```

- 새 경로와 새 에러는 없다. 하루의 답에 칸 하나가 는다 (← 고른 안과 버린 안)
- 작업과 단계는 싣지 않는다. `call`의 행동에 있다 (← 고른 안과 버린 안)
- 이름과 까닭은 서버가 바꾸지 않는다. 쉬운 글은 화면이 정한다 (← 상황별 동작)

### 게이트 줄 읽기

```ts
export type GateLine = {
  name: string;
  outcome: HookOutcome;
  reason: string | null;
  startedMs: number;
  session: string | null;
};
// HookLog에 더한다
gateLines: GateLine[];
```

- 시작한 때는 줄의 때에서 걸린 시간을 뺀 것이다. 걸린 시간이 비었거나 수가 아니면 0으로 본다 (← 검증 세션)
- 시험 줄은 뺀다. `outsideLines.gate`의 수는 그대로 둔다 (← 검증 세션)
- 결과는 지금 `outcomeOf`로 가른다. `passed` · `blocked` · `skipped`는 그대로 싣고 나머지는 모두 `error`다. 모르는 결과의 낱말을 통과로 보이지 않으려는 것이다 (← 검증 세션)

### 백그라운드 읽기

- 결과 줄의 `toolUseResult.backgroundTaskId`가 글자면 그 결과는 `background: true`다. 부를 때의 `run_in_background`만 보면 도는 중에 넘어간 행동을 놓친다 (← 맥락)
- 끝은 `type: "queue-operation"` · `operation: "enqueue"`이고 `content`가 `<task-notification`으로 시작하는 줄이다. 그 안의 `<tool-use-id>`와 줄의 때만 읽어 `{ kind: "background-end"; call; atMs }`를 낸다 (← 검증 세션)
- 번호가 없는 알림은 버린다. 깨진 줄로 세지 않는다 (← 검증 세션)
- 사람이 친 글을 가르는 `NOT_TYPED_PREFIXES`는 그대로다 (← 검증 세션)
- 색인의 `events`에 `background INTEGER` 칸 하나를 더한다. `background-end`는 지금 있는 `kind` · `call` · `at_ms` 칸을 쓴다. 표의 꼴에서 판을 셈하므로 색인은 지우고 다시 만들어진다 (← 맥락)

가린 샘플:

```json
{"type":"user","timestamp":"2026-12-01T00:00:01.000Z","message":{"content":[{"type":"tool_result","tool_use_id":"call-1","content":"…"}]},"toolUseResult":{"backgroundTaskId":"task-1"}}
{"type":"queue-operation","operation":"enqueue","timestamp":"2026-12-01T00:03:00.000Z","content":"<task-notification>\n<task-id>task-1</task-id>\n<tool-use-id>call-1</tool-use-id>\n<status>completed</status>\n</task-notification>"}
```

### 부른 행동 찾기

```ts
linkChecks(options: {
  gateLines: GateLine[];
  files: AgentFile[];
  range: Range;
  actions: Pick<DayAction, "call">[];
}): Check[]
```

1. 게이트 줄의 세션이 적힌 파일(본 에이전트와 맡긴 에이전트)이 하나도 없으면 뺀다. 다른 프로젝트의 줄이다 (← 테스트 계획)
2. 그 세션의 파일마다 셸 행동의 도는 동안을 구한다. 백그라운드가 아니면 부른 때부터 결과의 때까지, 백그라운드면 부른 때부터 `background-end`의 때까지다. 끝을 모르면 아직 돈다 (← 고른 안과 버린 안)
3. 부른 때가 게이트가 시작한 때보다 1초 넘게 늦지 않고, 끝난 때가 시작한 때보다 이르지 않은 것을 고른다. 1초는 기록의 때가 초까지만 적혀서 둔다 (← 검증 세션)
4. 백그라운드가 아닌 것이 있으면 가장 이른 것, 없으면 백그라운드 가운데 가장 늦은 것이다 (← 고른 안과 버린 안)
5. 부른 행동을 찾았으면 그 행동이 이날의 `actions`에 있을 때만 싣는다. 자정을 넘긴 확인은 그 행동의 날에 든다 (← 열린 질문과 누가 정하나)
6. 못 찾았으면 시작한 때가 이날일 때만 `call: null`로 싣는다 (← 고른 안과 버린 안)

- 이어 연 세션은 앞 세션의 행동을 베껴 갖는다. 겹친 행동을 줄인 목록은 주인이 뒤 세션으로 바뀔 수 있어, 2번은 줄이기 전의 파일을 세션으로 찾는다 (← 검증 세션)
- 결과를 못 남긴 채 죽은 셸 행동이 있으면 그 세션의 뒤 게이트가 그 행동에 이어질 수 있다. 시스템 문서에 한계로 적는다 (← 검증 세션)

### 글

| 기록                                                       | 보이는 글                                                                     |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `gate` · `tests-unchanged` · `tests-pass` · `local-verify` | 시작 준비 · 테스트 보존 · 테스트 실행 · 올리기 전 검증                        |
| `passed` · `blocked` · `skipped` · `error`                 | 통과 · 막힘 · 건너뜀 · 오류                                                   |
| `gate`의 `baseline` · `open` · `differs`                   | 기준선에 동의가 없다 · 안 정한 것이 남았다 · 문서가 설계서와 다르다           |
| `tests-unchanged`의 `changed`                              | 테스트 파일이나 테스트 설정이 바뀌었다                                        |
| `tests-pass`의 `failed`                                    | 테스트가 실패했다                                                             |
| `local-verify`의 `failed` · `dirty` · `moved`              | 검증 명령이 실패했다 · 커밋 안 한 변경이 있다 · 검증하는 동안 커밋이 바뀌었다 |
| `nodocs` · `prci` · `cached`                               | 설계 문서가 없다 · PR의 CI가 대신 본다 · 앞의 결과를 다시 썼다                |

- `gate`의 까닭은 여럿이 `+`로 이어져 온다(`baseline+open`). 갈라서 저마다 글로 바꾸고 `·`로 잇는다 (← 검증 세션)
- 표에 없는 이름과 까닭은 기록의 글자를 그대로 보인다. 막힘의 까닭이 비었으면 「까닭이 기록에 없음」이고, 다른 결과의 까닭이 비었으면 줄을 두지 않는다 (← 상황별 동작)
- 표시의 이름은 「테스트 실행 막힘」이다. 묶음이면 이름과 결과마다 「테스트 실행 막힘 3번」을 `·`로 잇는다 (← 상황별 동작)
- 풍선은 이름과 결과, 까닭, 때, 「구현 · 명령 (추정)」의 차례다 (← 상황별 동작)

### 수

- `countChecks(day, workKey)`는 돈 수와 막힌 수를 낸다. 작업을 안 고르면 못 찾은 것도 들고, 고르면 그 작업의 행동이 부른 것만 든다. 지금 규칙 위반의 수와 같은 법이다 (← 상황별 동작)
- 오류는 돈 수에만 든다 (← 검증 세션)
- 단계마다의 수는 부른 행동의 단계로 센다. 단계 기록이 없는 날은 「단계 모름」에 모인다 (← 상황별 동작)

### 왼쪽 칸의 높이

- 칸의 높이는 행동의 줄 수로 구한 높이와 글이 차지하는 높이 가운데 큰 것이다 (← 상황별 동작)
- 넓은 화면(1000px 이상)은 이름과 행동의 수가 한 줄, 「훅 막힘 · 위반」이 한 줄, 「게이트 · 막힘」이 한 줄이다. 좁은 화면은 저마다 한 줄이다. 넓은지는 `shared/model/wide-window`의 `useIsWideWindow`로 안다 (← 맥락)
- 글의 높이는 이름 20px, 나머지 줄마다 16px, 위아래 합쳐 10px이다. 넓은 화면의 세 줄이 62px로 그림과 같다. 글이 두 줄을 안 넘으면 줄 수의 높이를 그대로 쓴다. 안 그러면 게이트가 없는 날의 칸도 높아진다 (← 검증 세션)

### 자리

자리는 그림에서 확인한 값을 쓴다. 가로는 시작한 때이고, 세로의 제자리는 부른 행동의 네모에서 훅 막힘과 같은 높이다. (← 고른 안과 버린 안)

1. 막힘을 단계와 흐림이 같은 것끼리 26px 안이면 묶는다
2. 묶음마다 제자리, 15px 아래, 15px 위, 30px 위의 차례로 빈 자리를 찾는다. 그 뒤로도 15px씩 위로 올려 빌 때까지 찾는다. 훅 막힘과 먼저 놓은 게이트 막힘, 커밋 · PR · 머지의 표시, 그 수의 글과 겹치면 찬 것이다
3. 통과 · 건너뜀 · 오류를 단계와 흐림이 같은 것끼리 34px 안이면 묶는다
4. 묶음 안의 때를 앞에서부터 보고, 막힘의 표시와 글에 안 걸리고 같은 단계의 앞 통과 표시에서 30px 떨어진 첫 때에 둔다. 없으면 안 그린다

- 막힘은 13px 네모에 `device-gate`, 1px `ink` 테, 2px `surface` 띠다. 통과는 8px 네모에 `surface`와 `ink` 테, 건너뜀은 같은 네모에 끊긴 흐린 테다 (← 맥락)
- 오류는 건너뜀과 같은 모양이고, 풍선과 상세에 「오류 · 검사하지 못했다」라고 쓴다. 묶음에 오류가 하나라도 있거나 통과가 하나도 없으면 건너뜀의 모양으로 그린다. 그래서 오류가 통과로 보이지 않는다 (← 열린 질문과 누가 정하나)
- 누르는 칸은 24px 네모다. 이웃한 표시(훅 막힘 · 게이트)와 겹치면 두 가운데의 중간까지만 받는다. 가로로 더 떨어졌으면 가로를, 아니면 세로를 줄인다. 그래서 15px 내린 표시가 훅 막힘의 동그라미를 덮지 않는다 (← 열린 질문과 누가 정하나)
- 표시의 바깥 요소에 `data-keep-shape`를 달고 중심점은 표시의 가운데다 (← 우리 칸)
- 옆의 글은 묶이지 않은 표시에 이름만 쓴다. 지금 `fitSideTexts`처럼 겹치면 뺀다. 훅 막힘의 글이 먼저다 (← 검증 세션)

## 공통 관심사

- 보안 · 개인정보: 까닭은 하네스가 정한 낱말이고 글자로만 그린다. 명령 원문과 알림의 글은 서버 밖으로 나가지 않는다 (← 상세 설계)
- 운영: 올린 뒤 처음 켤 때 색인을 다시 만든다. 지금 코드로 잰 값은 32초쯤이다. 백그라운드를 읽는 코드가 든 뒤 다시 잰다 (← 추정 모음)
- 비용: 새 의존성과 밖으로 나가는 요청이 없다 (← 검증 세션)

## 테스트 전략

- 서버: 기록 읽기는 `sources/*.test.ts`, 부른 행동 찾기는 `model/checks.test.ts`가 본다. 하루의 답에 실리는지는 `model/day.test.ts`와 `day-routes.test.ts`가 본다 (← 검증 세션)
- 화면: 자리의 셈은 `lib/check-places.test.ts`, 글과 수는 `model/*.test.ts`, 이어졌는지는 `app/app.timeline-checks.test.tsx`가 본다 (← 검증 세션)
- 끝까지 확인: 지어낸 기록과 실제 기록으로 서버를 띄워 1440과 720에서 본다 (← 테스트 계획)

## 배포와 롤백

- 이 컴퓨터에서만 돈다. 서버와 화면이 한 PR에 든다 (← 검증 세션)
- 되돌리기는 PR을 되돌리는 것이다. 그때도 색인을 한 번 더 만든다. 사용자가 적은 값은 색인에 없다 (← 상세 설계)
- 표의 꼴이 다른 두 판이 같은 자료 폴더를 쓰면 서로 색인을 지운다. 확인하려고 띄우는 서버는 임시 자료 폴더를 쓴다 (← 검증 세션)

## 결정

ADR의 세 조건(되돌리기 비싸다 · 코드만 보면 이유를 모른다 · 버린 방법이 있다)을 모두 넘는 기술 결정이 없다. 다섯 모두 PR 하나로 되돌아가고, 쌓인 기록이나 레포 밖을 고치지 않는다. 그래서 여기에 적는다.

- 부른 행동을 찾는 법: 돌던 셸 행동 가운데 가장 이른 것, 없으면 백그라운드 가운데 가장 늦은 것이다. 버린 안은 잇지 않는 것과, 백그라운드를 안 보고 바로 앞 행동의 작업만 쓰는 것이다. 기록에 부른 번호가 없다. 주체: 지휘 · 트랙 (← 고른 안과 버린 안)
- 답에 싣는 타입: 「확인」 하나다. 버린 안은 게이트 전용 타입과, 작업 · 단계를 따로 싣는 것이다. 나중에 다른 출처를 더할 수 있고 두 번 싣지 않는다. 주체: 트랙 (← 고른 안과 버린 안)
- 겹침을 푸는 법: 훅 막힘은 두고 게이트 막힘을 내린다. 버린 안은 처음부터 위로 올리는 것이다. 올리면 위 단계의 칸에 있는 커밋의 수를 가린다. 잃는 것은 행동의 네모를 13px 덮는 것이다. 주체: 트랙 (← 고른 안과 버린 안)
- 통과의 양보: 자리가 없으면 안 그린다. 버린 안은 가까운 묶음의 수에 더하는 것과 다 그리는 것이다. 더하면 틀린 때를 말한다. 주체: 트랙 (← 고른 안과 버린 안)
- 못 찾은 게이트의 자리: 바닥에 안 그리고 수로 알린다. 버린 안은 작업의 칸이나 가까운 행동의 위에 두는 것이다. 그 밑의 행동이 부른 것으로 읽힌다. 주체: 트랙 (← 고른 안과 버린 안)
