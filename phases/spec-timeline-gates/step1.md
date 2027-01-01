# Step 1: define-check-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「계약」 · 「불변 규칙」의 R-1 · R-6 · R-7
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/contract.ts
- apps/playback/server/src/model/day.ts
- apps/playback/web/src/shared/api/contract.ts
- apps/playback/web/src/shared/api/index.ts
- apps/playback/web/src/shared/api/schemas.ts
- apps/playback/web/src/entities/day/api/day.msw.ts

## 의도

- 채우는 수용 조건: 없음 — 서버와 화면이 나란히 만들 수 있게 답의 꼴을 먼저 굳힌다

## 작업

- `tdd: false`: 수용 조건을 맡지 않는다. 계약의 꼴만 굳힌다
- 시작 조건: 핀치를 빠르게 하는 PR의 머지. 지휘가 알리면 origin/main을 받고, 이 계획의 파일과 이름이 그대로인지 먼저 맞춘다
- 굳히는 계약: 하루의 답에 `checks: Check[]`가 는다. 새 경로 · 요청 · 에러는 없다
- `contract.ts`에 `Check`와 `DayResponse.checks`를 더한다. 글은 ARCHITECTURE의 것을 쓴다
- `buildDay`는 `checks: []`를 낸다. 실제 값은 서버 phase가 채운다
- 화면의 `shared/api`가 `Check`를 다시 내보내고, `daySchema`가 `checks`를 검사한다. `sampleDay`에 `checks: []`를 더한다
- `DayResponse` 전체를 글자로 적은 테스트는 검증 세션이 `checks: []`를 더해 먼저 커밋한다. `bun run typecheck`와 `bun run test`가 깨지는 자리로 찾는다(`day.test.ts` · `day-routes.test.ts` · `day-queries.test.ts` · `first-view.test.ts`부터 본다)
- 예상 냄새:
  - speculative_generality: `source`는 `"gate"` 하나만 둔다. 다른 출처의 갈래를 미리 만들지 않는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다
- `bun run build` 통과

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md 「불변 규칙」 · 「경계 · 의존 방향」과 위 규칙에 견준다
3. 결과는 검증 세션이 `index.json`에 적는다: 성공 `completed` + `summary` · 판정 상한을 넘으면 `error` + `error_message` · 못 정하면 `blocked` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 실제 기록 · 로컬 경로를 파일과 커밋에 넣지 않는다
