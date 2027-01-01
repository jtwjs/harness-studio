# Step 2: settle-check-places

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-8 · AC-9 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「자리」 · 「결정」의 「겹침을 푸는 법」 · 「통과의 양보」 · 「불변 규칙」의 R-3 · R-4
- .claude/rules/frontend.md: 「언어」 · .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 — 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/lib/check-places.ts · lib/check-places.test.ts(새 파일)
- apps/playback/web/src/pages/timeline/lib/block-marks.ts(묶고 올리는 본)
- apps/playback/web/src/pages/timeline/config/mark-sizes.ts
- .claude/design/DESIGN.md: 「막힘 표시」 · 「바닥과 단계 칸」 · 「간격과 모서리」. 토큰은 apps/playback/web/src/app/styles/index.css

## 의도

- 채우는 수용 조건: AC-8 · AC-9 — 어느 확대에서도 막힘끼리 겹치지 않고, 통과가 막힘을 가리지 않는다

## 작업

- 게이트 · 작업 · 단계를 모르는 순수 함수다. 받는 것은 이미 놓인 표시와 수의 글의 자리, 놓을 것의 가로 자리와 제자리의 세로다
- `settleStops`: 막힘을 26px로 묶고 0 · +15 · −15 · −30의 차례로 빈 자리를 찾는다. 그 뒤로도 빌 때까지 15px씩 올린다
- `settlePasses`: 통과 · 건너뜀 · 오류를 34px로 묶고, 묶음 안에서 처음 빈 때에 둔다. 같은 단계의 앞 표시와 30px 떨어진다. 없으면 낸 것에서 빠진다
- `shareHits`: 24px 누르는 칸을 이웃과의 가운데까지 줄인다
- 묶는 계산은 `gatherMarks`를 쓴다. 수는 `config/mark-sizes.ts`에 이름을 붙여 둔다
- 테스트는 완료 기준이 말하는 결과(겹치지 않는다 · 빠진다)를 단언하고 자리의 수를 베끼지 않는다
- 예상 냄새:
  - long_parameter_list: 이미 놓인 것은 묶음 하나로 받는다
  - loops: 앞 자리에 기대는 차례 셈만 되풀이로 두고, 나머지는 거르고 바꾸는 꼴로 쓴다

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
