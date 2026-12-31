# Step 11: open-whole-work

## 읽어야 할 파일

- CLAUDE.md
- docs/system/timeline.md
- docs/plans/playback-first-2026-12-29/DESIGN-DOC.md의 「8. 상황별 동작」 「타임라인을 처음 연다」 줄과 「테스트 계획」 AC-175
- .claude/rules/frontend.md · .claude/rules/hooks.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/web/src/pages/timeline/`의 `model/opened-view.ts` · `model/use-opened-view.ts` · `model/board-frame.ts` · `model/day-works.ts` · `model/follow-end.ts` · `model/use-follow-end.ts` · `model/map-scene.ts` · `lib/time-ticks.ts` · `ui/stage-board/stage-board.tsx`

## 의도

- AC-175: 주소에 때 · 길이 · 고른 행동이 없으면 고른 작업의 그날 처음부터 끝까지를 화면에 담는다
- 하루가 몇 분뿐이면 작은 지도의 눈금에 같은 때가 거듭 나오는 결함을 고친다

## 작업

- 처음 여는 범위는 「이 작업의 때에 맞춤」과 같은 계산이다. 작업의 처음과 끝, `fitRange`를 같이 쓰고 계산을 하나 더 만들지 않는다. 가장 좁은 확대는 `fitRange`가 이미 지킨다. 새 한도를 만들지 않는다
- 도는 작업이면 연 때의 범위를 지킨다. 하루를 다시 받아도 범위가 늘지 않게 `useOpenedView`가 지키는 값에 담는다
- 처음 연 범위 그대로면 새 행동을 따라가지 않고 「새 행동 N개」를 보인다. `followEnd`의 `hasSelected`는 `isHeld`로 바뀐다. 네모를 골랐거나 처음 연 범위 그대로인 것을 함께 뜻한다
- 처음 열었을 때의 지금 행동과 위아래로 굴릴 자리는 지금처럼 막힌 자리다. 범위의 가운데로 옮기지 않는다
- 바꾸지 않는 것: 어느 작업을 고르는지, 작업을 고를 때 보던 때와 길이를 지키는 것, 이어짐 칸으로 연 날의 자리, 모든 작업을 고른 주소, 때만 있고 길이가 없는 주소의 길이
- 작은 지도의 눈금 간격은 1분보다 좁히지 않는다. 바닥의 눈금자는 초를 쓰므로 그대로 둔다
- `FIRST_LENGTH_MS`의 설명처럼 틀리게 되는 글을 같이 고친다
- 멈춤: 프론트 장부 「멈춤」에 걸리거나 위의 「바꾸지 않는 것」이 바뀌어야 하면 멈추고 알린다
- 예상 냄새: `duplicated_code`(작업의 처음과 끝을 두 번 셈) · `temporary_field`(범위가 있을 때만 쓰는 칸)

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
