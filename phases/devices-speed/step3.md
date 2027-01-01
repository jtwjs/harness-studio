# Step 3: server-picks-last-day

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-null-in-type
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/routes.ts: `scopeOf` · `answerScoped` · `answerRules`
- apps/playback/server/src/rule-records.ts: `Period` · `RuleScope` · `readHooks` · `readRules`
- apps/playback/server/src/day-routes.ts: `findLastDay` · `readLastDays`
- 이 동작을 단언하는 테스트. 검증 세션이 고쳐 커밋한다
  - apps/playback/server/src/routes.test.ts · day-routes.test.ts: 기간을 받는 규칙 경로

## 의도

- 채우는 수용 조건: AC-3. 마지막 날을 프로젝트 목록에서만 알 수 있어 화면이 두 부름을 차례로 기다린다

## 작업

- `GET /api/rules`만 `days`를 `lastDay` 없이 받는다. 상세와 까닭의 경로는 지금처럼 400이다. `lastDay`만 오거나 꼴이 틀리면 400이다. 둘 다 없으면 지금처럼 모든 기록이다
- 마지막 날을 아직 모르는 기간은 타입으로 드러낸다. `Period`의 `lastDay`를 느슨하게 하지 않고 목록만 받는 타입을 따로 둔다
- `readRules`는 step 1에서 한 번 찾은 프로젝트들로 마지막 날을 정한다. 프로젝트 찾기를 한 요청에서 두 번 하지 않는다
- 날을 정하는 법은 프로젝트 목록의 `lastDay`와 같은 함수를 쓴다. 행동이 없으면 `now()`의 이 컴퓨터 날짜다. 없는 프로젝트는 지금처럼 404다
- 세션 기록을 읽지 못하고 프로젝트를 안 골랐으면 오늘로 하고 지금처럼 훅의 줄을 낸다
- 예상 냄새
  - duplicated_source_of_truth: 마지막 날을 세는 코드를 새로 만들지 않는다
  - duplicated_code: 날짜로 바꾸는 함수가 이미 있으면 그것을 쓴다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- `phases/devices-speed/PLAN.md` 「정한 것」의 「하지 않는 것」을 만들지 않는다. 그것이 필요해 보이면 멈추고 알린다
