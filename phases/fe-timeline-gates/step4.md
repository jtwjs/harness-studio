# Step 4: size-lanes-by-text

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-14 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「수」 · 「왼쪽 칸의 높이」 · 「불변 규칙」의 R-7
- .claude/rules/frontend.md: 「언어」 · .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 — 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/model/stage-lanes.ts
- apps/playback/web/src/pages/timeline/model/day-board.ts
- apps/playback/web/src/pages/timeline/lib/lane-stack.ts
- apps/playback/web/src/pages/timeline/model/stage-lanes.test.ts · model/day-board.test.ts(새 파일)
- .claude/design/DESIGN.md: 「막힘 표시」 · 「바닥과 단계 칸」 · 「간격과 모서리」. 토큰은 apps/playback/web/src/app/styles/index.css

## 의도

- 채우는 수용 조건: AC-14 — 단계마다 게이트의 수를 세고 글이 들어갈 만큼 칸을 높인다

## 작업

- `LaneCount`에 `checks: { ran, blocked }`를 더한다. 단계는 부른 행동의 `laneOf`로 정한다
- `stackLanes`가 칸마다 행동의 줄 수와 글의 높이를 받아 큰 것을 쓴다. 글의 높이는 `model`에서 줄 수로 셈해 넘긴다
- `layDay`가 넓은 화면인지 받는다. 값은 다음 step의 화면이 넘긴다. 이 step에서는 부르는 곳이 `true`를 넘겨 지금 높이를 지킨다
- 게이트가 없고 글이 세 줄보다 적은 단계의 높이는 지금과 같다
- 옛 테스트: `layDay`나 `stackLanes`를 부르는 테스트를 `model/*.test.ts` · `lib/*.test.ts`에서 찾아 같이 고친다. 테스트 파일은 검증 세션이 넘기기 전에 커밋한다. 구현 세션은 고치지 않는다
- 예상 냄새:
  - flag_driven_generality: 넓은지의 값은 글의 줄 수를 정하는 함수 하나만 본다
  - duplicated_source_of_truth: 줄 수를 정하는 규칙을 부품과 두 번 적지 않는다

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
