# Step 4: scoped-rule-detail

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-4 · AC-5
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/rule-records.ts`의 `readHook`(본보기) · `readRule` · `apps/playback/server/src/routes.ts`의 `answerRule` · `apps/playback/server/src/model/rule-rows.ts`와 짝 테스트

## 의도

- 수용 조건: AC-4와 AC-5의 서버 쪽. 규칙 하나를 열면 언제 · 어느 작업에서 · 어느 자리를 어겼는지 보인다

## 작업

- `readRule(logs, scope, id)`로 바꾸고 `answerRule`이 고른 기간과 프로젝트를 넘긴다. 줄은 목록과 같은 함수에서 나온다. 그 범위의 목록에 줄이 없는 규칙이면 `not-found`다
- `verdicts`: 한 번 부른 판정마다 하나이고 새것부터다
  - 작업은 `judged`가 정한 것이고 `key` · `name` · `track`을 낸다. 기준 브랜치의 세션이나 모르는 작업은 `null`이다
  - `places`는 그 부름에서 그 규칙의 어김 줄이 적은 자리 모두다. 기록의 차례이고 같은 자리는 한 번만 낸다. 자리를 안 적은 줄은 뺀다
  - 결과마다의 수는 `row.judgments`와 같다
- `ruleProjects`: 프로젝트마다 판정의 수 · 어긋난 작업 · 규칙이 있는 파일 · 규칙의 글을 낸다. 글은 그 프로젝트의 규칙 파일에서 읽은 것이고, 프로젝트끼리 글이 같은지는 화면이 가른다
  - 프로젝트를 골랐으면 그 프로젝트 하나만이다
- `pairs`도 고른 범위의 판정에서 센다
- 예상 냄새: `feature_envy`: 판정을 한 부름으로 묶는 일은 `onePerVerdict`가 있는 `rule-rows.ts`에 둔다

## Acceptance Criteria

- `verify.typecheck` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
  - 자리 둘을 적은 어김은 판정 하나이고 자리 둘을 낸다
  - 상세의 줄은 목록의 줄과 같다
  - 결과마다의 수를 더하면 줄의 판정 수와 같다
  - 프로젝트마다의 위반을 더하면 줄의 위반과 같다
  - 고른 범위에 없는 규칙은 없다고 답한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-be/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
