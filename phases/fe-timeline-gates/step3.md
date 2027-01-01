# Step 3: place-board-checks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-7 · AC-8 · AC-9 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「자리」 · 「글」 · 「불변 규칙」의 R-1 · R-3 · R-4
- .claude/rules/frontend.md: 「언어」 · .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 — 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/model/board-checks.ts · model/board-checks.test.ts(새 파일)
- apps/playback/web/src/pages/timeline/model/board-scene.ts
- apps/playback/web/src/pages/timeline/model/side-texts.ts
- apps/playback/web/src/pages/timeline/model/board-marks.ts(본)
- apps/playback/web/src/pages/timeline/model/board-made.ts
- apps/playback/web/src/pages/timeline/model/board-window.ts

## 의도

- 채우는 수용 조건: AC-7 · AC-8 · AC-9 — 확인을 부른 행동의 줄과 때에 표시로 놓는다

## 작업

- `placeBoardChecks(checks, board, window, { marks, made, selectedCall }) → BoardCheck[]`를 만든다. `BoardCheck`는 마지막 행동의 `call` · 묶은 `checks` · 결과 · 가운데 `x` `y` · 누르는 칸 · `count` · `isDim` · `isSelected` · 옆의 글 `name | null`이다
- `call`이 `null`인 확인은 놓지 않는다. 단계와 흐림이 다르면 묶지 않는다
- `placeScene`이 훅 막힘의 자리를 정한 뒤에 부르고 `BoardScene.checks`에 담는다. 훅 막힘의 계산에는 아무것도 넘기지 않는다
- `fitSideTexts`가 훅 막힘의 글을 먼저 놓고 게이트의 글을 놓는다. 훅 막힘의 글은 게이트의 표시와 겹치면 지금처럼 빠진다
- 창 밖의 표시는 `window.isNear`로 거른다. 자리는 거르기 전에 정해, 끌어도 표시가 안 튄다
- 예상 냄새:
  - large_class: 자리의 셈은 `lib/check-places.ts`에 두고 여기서는 확인을 표시로 바꾸기만 한다
  - inconsistent_patterns: 낸 것의 꼴은 `BoardMark` · `BoardMade`를 따른다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md 「불변 규칙」 · 「경계 · 의존 방향」과 위 규칙에 견준다
3. 결과는 검증 세션이 `index.json`에 적는다: 성공 `completed` + `summary` · 판정 상한을 넘으면 `error` + `error_message` · 못 정하면 `blocked` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 실제 기록 · 로컬 경로를 파일과 커밋에 넣지 않는다
