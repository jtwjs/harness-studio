# Step 2: judged-works

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-41 · 「범위」의 「어긋난 작업」 뜻
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/model/day-violations.ts` · `apps/playback/server/src/model/range-records.ts` · `apps/playback/server/src/model/hook-drift.ts`(본보기)와 짝 테스트
- `apps/playback/server/src/model/rule-rows.ts`의 `onePerVerdict` · `apps/playback/server/src/model/works.ts`의 `groupWorks`

## 의도

- 수용 조건: AC-41. 위반을 세는 작업이 타임라인 · [작업]과 같아야 세 화면의 수가 맞는다

## 작업

- `day-violations.ts`에서 판정 하나의 작업을 정하는 부분을 떼어, 위반이 아닌 판정에도 쓴다
  - `placeJudgments(...)`: 받은 판정마다 `{ judgment, work: string | null }`을 낸다. 받는 값은 지금 `findViolations`와 같다
  - 작업을 정하는 법은 지금 그대로다: 브랜치의 작업, 모르면 그 세션이 판정 앞에 마지막으로 한 행동의 작업, 그 작업이 범위에 없으면 `null`
  - `findViolations`는 이 결과에서 위반만 골라 지금과 같은 답을 낸다. 부르는 쪽의 답이 바뀌지 않는다
- `readLinkedRange`의 답에 `judged`(범위 안의 모든 판정에 작업을 붙인 것)를 더한다
- 새 파일 `model/rule-drift.ts`
  - `gatherRuleDrift({ judged, works }): RuleDrift[]`. `RuleDrift = { rule: string; drifted: Set<string>; seen: Set<string> }`
  - `seen`은 위반이나 지킴 판정이 있는 작업, `drifted`는 위반이 있는 작업이다. 해당 없음과 모름은 어느 쪽에도 넣지 않는다
  - 기준 브랜치의 세션(`kind`가 `work`가 아닌 것)과 작업을 모르는 판정은 뺀다. 훅의 셈과 같다
  - `ruleGroupOf(judgments: Judgments): RuleGroup`. 판정이 없으면 `not-judged`, 위반이 있으면 `violated`, 지킴이 있으면 `kept`, 나머지는 `never-hit`이다
- 예상 냄새: `duplicated_code`: 작업을 정하는 법을 새로 쓰지 않고 `placeJudgments` 하나를 같이 쓴다
- 예상 냄새: `cyclic_dependency`: `rule-drift.ts`는 `range-records.ts`에서 타입만 가져온다

## Acceptance Criteria

- `verify.typecheck` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
  - 브랜치 둘에서 판정했으면 작업 둘로 센다. 한 작업의 세션 둘은 작업 하나다
  - 같은 작업에 위반과 지킴이 다 있으면 `drifted`와 `seen`에 한 번씩 든다
  - 해당 없음만 있는 작업은 `seen`에 없다
  - 하루와 기간의 위반은 지금과 같다(있던 테스트가 그대로 통과한다)

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-be/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
