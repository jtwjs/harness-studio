# Step 1: drifted-branches

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「범위」의 「어긋난 브랜치」 뜻 · 「수용 조건」의 AC-219 · AC-220
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- 규칙 파일은 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/model/rule-drift.ts` · `model/works.ts` · `model/range-records.ts`의 `readLinkedRange` · `model/rule-detail.ts` · `model/rule-rows.ts` · `rule-records.ts` · `contract.ts`

## 의도

- 수용 조건: AC-219 · AC-220. 규칙마다 위반이 PR을 넘어 또 났는지를 센다
- 결정: 규칙의 첫 수는 작업이 아니라 브랜치로 센다(사용자, 2027-01-01)

## 작업

- `gatherRuleDrift`가 브랜치로 센다. `drifted`와 `seen`에는 브랜치의 이름이 든다. 판정 줄의 `branch`를 쓰고, 세션의 행동이나 트랙으로 짐작하지 않는다
- `<앞 이름>--<phase>`는 같은 프로젝트의 행동이나 판정에 앞 이름의 브랜치가 있으면 그 이름으로 센다. 없으면 자기 이름이다. 가르는 법은 `works.ts`가 이미 아는 것을 같이 쓴다
- 브랜치가 없는 판정(`null`과 깃이 주는 `HEAD`)과 기준 브랜치의 판정은 두 집합에 넣지 않는다. 그 가운데 위반과 지킴의 수를 `leftOut`으로 낸다
- 행동이 범위에 없어도 판정에 브랜치가 있으면 센다
- 계약: `RuleDetailResponse`에 `leftOutOfDrift: number | null`을 더한다. 글 규칙만 값이 있다. 위반과 지킴 가운데 브랜치를 모르거나 기준 브랜치에서 해 `row.drifted`에 못 넣은 판정의 수다. 세지 못했으면 `null`이다. `RuleRow.drifted`와 `RuleProject.drifted`의 설명을 글 규칙은 브랜치로 센다고 맞춘다
- 계약: `RuleVerdict`에 `branch: string | null`을 더한다. 어긋난 브랜치로 센 이름이라 갈래 브랜치는 앞 이름이다. 기준 브랜치는 그 이름이고, 브랜치를 모르거나 프로젝트를 모르는 판정은 `null`이다
- 앞 이름은 그 프로젝트가 받은 행동과 판정 전부에서 찾는다. 기간 밖의 것과 해당 없음 · 모름도 든다. 기간에 따라 이름이 달라지지 않게 하려는 것이다
- 화면의 스키마(`apps/playback/web/src/shared/api/schemas.ts`의 `ruleDetailSchema`와 판정의 스키마)에 같은 칸을 더한다. 화면의 모양은 step 2가 고친다
- 줄의 차례는 그대로 둔다: 묶음, 어긋난 것이 많은 것, 위반이 많은 것, id
- [작업] · 타임라인 · 훅의 표가 세는 작업은 고치지 않는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: `--`를 가르는 법을 두 번 쓰지 않는다

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 진짜 기록에서 판정 줄을 따로 세어 규칙마다 견준다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-branch/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
