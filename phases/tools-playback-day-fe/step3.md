# Step 3: time-layout

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-25 · AC-59 · AC-174 · AC-178 · 「상황별 동작」의 「타임라인에서 어느 작업도 돌지 않은 틈이 5분보다 길다」 · 「네모의 폭을 정한다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「세는 법」의 「돈 시간은」 · 「어느 작업도」로 시작하는 줄
- .claude/design/DESIGN.md: 「타임라인」의 「네모」 · 「바닥과 단계 칸」
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · .claude/rules/frontend.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-59 · AC-174의 계산과 AC-25 · AC-178의 계산. 자리를 순수 함수로 재야 그림 없이 확인할 수 있다

## 작업

- 첫 일: 계약의 `DayAction`에 더해진 `delegated: { by: string | null } | null`과 `waitedForUser: boolean`을 `entities/day`의 검사 스키마와 만든 값(`api/day.msw.ts`)에 더한다. 만든 값에는 네 경우가 있어야 한다: 맡긴 행동이 같은 날에 있음 · 번호는 알고 그 행동이 이 날에 없음 · 번호를 못 찾음(`by: null`) · 사용자를 기다린 행동
- 모두 순수 함수다. DOM과 React를 쓰지 않는다. 업무 규칙을 아는 계산(행동의 폭 · 이음)은 `apps/playback/web/src/pages/timeline/model/`에, 때와 자리만 아는 계산(축 · 줄 나누기 · 표시 겹침)은 `apps/playback/web/src/pages/timeline/lib/`에 둔다(calc-rules-in-model)
- `model/action-spans.ts`: `spanActions(actions, nowMs)`: 행동마다 `call` · `startMs` · `runEndMs` · `endMs`. 차례는 받은 그대로다. `runEndMs`는 결과가 온 때이고, 결과가 아직이거나 `waitedForUser`면 `null`이다. `endMs`는 아래 둘 가운데 늦은 때다
  - 자기 때의 끝: `runEndMs`가 있으면 그때(5분에서 자르지 않는다). 사용자를 기다렸으면 결과가 온 때와 「시작에서 5분」 가운데 이른 때. 결과가 아직이고 다음 행동이 없으면 `nowMs`와 「시작에서 5분」 가운데 이른 때
  - 다음까지의 끝: 같은 `agent`의 다음 행동의 시작과 「시작에서 5분」 가운데 이른 때. 다음 행동이 없으면 없다
- `lib/time-scale.ts`: `createTimeScale({ spans, foldAfterMs, minuteX, foldX })`: 어느 네모도 없는 틈이 `foldAfterMs`보다 길면 접은 축. `toX(ms)` · `toMs(x)` · `folds`(`startMs` · `endMs` · `startX`) · `widthX`를 준다. 첫 네모의 시작이 0이다. 1분의 폭은 넘겨받는 `minuteX`이고, 접은 틈의 폭은 `foldX`다. 접은 틈 안의 때는 비례로 놓는다. 5분은 `config/timeline.ts` 한 곳에 둔다
- `lib/lane-rows.ts`: `assignRows(blocks: { id, owner, startMs, endMs }[])`: `{ rows: Map<id, 줄>, rowCount }`. 때의 차례로 받는다. 앞에 쓰던 줄이 비었으면 그 줄, 아니면 맨 앞의 빈 줄, 없으면 새 줄이다. 끝난 때에 시작하면 빈 줄이다
- `model/action-links.ts`: `linkActions({ actions, instructions })`: `{ from, to }[]`(부른 번호). 같은 에이전트의 이웃한 행동을 잇는다. 단계가 바뀌어도 끊지 않는다. 본 에이전트(`delegated`가 `null`)의 두 행동 사이에 그 작업의 지시가 들면 잇지 않는다. 맡긴 행동과 맡긴 에이전트의 첫 행동도 잇는다. `delegated.by`로 찾고 때로 짐작하지 않는다. 그 번호가 `actions`에 없거나 `by`가 `null`이면 선을 내지 않는다
- `lib/block-marks.ts`: `placeMarks(marks: { id, kind, x, againOf }[], { sizeX, pairGapX })`: `{ groups: { ids, x, level, paired }[], links: { from, to }[] }`. 같은 `kind`의 표시가 앞 묶음의 `x`에서 `sizeX` 안이면 그 묶음에 넣는다. `againOf`의 표시가 같은 묶음이면 `paired`가 참이고, 다른 묶음이면 `links`에 묶음의 번호로 잇는다. 묶음의 폭은 `sizeX`이고 `paired`면 `pairGapX`를 더한다. 겹치면 `x`는 두고 `level`을 비어 있는 가장 작은 수로 올린다
- 멈춤: .claude/rules/frontend.md: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. .claude/rules/design.md: 없음
- 예상 냄새: `primitive_obsession`: 밀리초와 픽셀을 섞지 않게 이름 끝에 `Ms`와 `X`를 붙인다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-fe/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
