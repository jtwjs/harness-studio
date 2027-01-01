# Step 3: scoped-rule-rows

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-3 · AC-4 · AC-6 · AC-134 · AC-145 · AC-194 · 「비기능」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/model/rule-rows.ts` · `apps/playback/server/src/day-routes.ts` · `apps/playback/server/src/model/hook-rows.ts`(본보기)와 짝 테스트

## 의도

- 수용 조건: AC-3 · AC-4 · AC-6 · AC-134 · AC-145. 지금 글 규칙은 고른 기간과 프로젝트를 보지 않고 모두 센다. AC-194의 더하기 법칙을 위반에도 지킨다

## 작업

- `readRules`가 글 규칙도 고른 기간과 프로젝트로 센다
  - 세는 판정은 고른 프로젝트들의 `read.judged`를 모은 것이다. 그래서 하네스의 위반은 프로젝트마다의 위반을 더한 것과 같다
  - 기간 안에 있고 시험이 아니지만 어느 프로젝트에도 들지 않은 위반은 `noProjectViolations`로 낸다. 프로젝트를 골랐으면 0이다
  - 세션 기록의 폴더를 읽지 못했고 프로젝트를 고르지 않았으면, 기간 안의 시험이 아닌 판정을 모두 세고 `drifted`는 기록 없음이다. 훅이 이미 그렇게 한다
- 글 규칙의 줄에 `group` · `drifted` · `violatedAt` · `judgedAt` · `judgedEver` · `files`를 채운다. `judgedEver`는 같은 프로젝트들에서 기간만 넓혀 센 판정의 수다
- `recordedFrom.violations`는 고른 프로젝트들의 판정 가운데 가장 이른 때다. 프로젝트를 고르지 않았으면 모든 판정에서 찾고, 판정이 없으면 `null`이다. 기간이 모두 그 앞이면 판정의 수는 0이 아니라 기록 없음이다
- 판정이 없는 규칙의 줄도 낸다. 프로젝트를 골랐으면 그 프로젝트의 규칙 파일에 있는 것만이다
  - 한 프로젝트에 작업 폴더가 여럿이면 본 클론의 규칙 파일을 쓰고, 본 클론에 규칙 폴더가 없을 때만 다른 작업 폴더의 것을 쓴다. `PlacedRanges["ranges"]`에 본 클론의 경로 `clone`을 더해 찾는다. 이 경로를 답에 싣지 않는다
- `judgments.must`와 `judgments.recommended`도 같은 범위로 센다. 한 줄의 두 합이 표의 줄과 어긋나지 않게 한다
- 글 규칙끼리의 차례: `violated` · `kept` · `never-hit` · `not-judged`의 묶음, 묶음 안은 어긋난 작업이 많은 것, 위반이 많은 것, id의 차례다
- 세션 기록을 두 번 읽지 않는다. 훅이 이미 읽은 범위(`readRangesWith`의 답)를 같이 쓴다
- 예상 냄새: `long_parameter_list`: 범위에 걸리는 값은 지금의 `scope` 묶음으로 넘긴다
- 예상 냄새: `divergent_change`: 프로젝트와 규칙 파일을 잇는 일은 `rule-records.ts`에, 세는 일은 `model/rule-rows.ts`에 둔다

## Acceptance Criteria

- `verify.typecheck` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
  - 기간 밖의 판정을 세지 않는다
  - 두 프로젝트의 위반을 더하면 모든 프로젝트의 위반과 같다
  - 프로젝트를 모르는 위반은 줄에 없고 따로 센다
  - 한 번 부른 판정에서 자리가 둘이면 위반 하나다
  - 본 클론과 작업 폴더에 같은 규칙이 있어도 줄은 하나다
- 시간: 검증 세션이 실제 기록으로 하네스의 30일 목록을 다섯 번 재고, 가운데 값과 그때 컴퓨터의 부하를 `summary`에 적는다. 서버의 답이 2초를 넘으면 다음 step을 시작하지 않고 지휘에 알린다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-be/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
