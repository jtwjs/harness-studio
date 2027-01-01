# Step 1: read-reasons

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-221
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」 · 경로 표의 `/reasons` 줄
- docs/system/devices.md: 「불변량」과 「하지 않는 것과 이유」에서 원문을 다룬 줄
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/code-smells.md
- 규칙 파일은 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/scene-source.ts` · `routes.ts`의 `answerSceneSource`와 규칙의 경로 · `sources/session-log.ts` · `sources/rule-log.ts` · `contract.ts`

## 의도

- 수용 조건: AC-221. 위반한 까닭을 보고 규칙의 글을 고칠지, 정말 위반인지 가른다
- 결정: 이번 PR에서 보인다(사용자, 2027-01-01). 상세를 연 때 따로 읽는다(지휘)

## 작업

- 경로 `GET /api/rules/rule/<규칙 id>/reasons?days=&lastDay=`. 기간을 읽는 법과 틀린 값의 답은 상세의 경로와 같다. 프로젝트로 거르지 않는다. 화면이 판정의 번호로 맞춘다
- 계약: `RuleReasonsResponse = { reasons: { call: string; place: string; reason: string }[] }`. `RuleVerdict`에 그 판정을 부른 번호 `call: string | null`을 더한다. 기록에 번호가 없으면 `null`이다. `place`는 판정 기록의 자리 글자 그대로이고, 자리가 없으면 빈 글자다
- 까닭을 읽는 파일은 `apps/playback/server/src/reason-source.ts`다. 짝 테스트가 그 이름이다
- 까닭은 그 세션의 `subagents/agent-<call>.jsonl`에서 읽는다. 파일은 세션 번호와 `call`로 바로 찾는다. 폴더를 훑지 않는다. `call`에 경로를 벗어나는 글자가 있으면 읽지 않는다
- 에이전트가 쓴 글의 줄 가운데 `어김 | <규칙> | <자리> | <까닭>` 꼴이고 규칙과 자리가 판정 기록과 글자까지 같은 것을 쓴다. 까닭 안의 `|`는 그대로 둔다. 같은 자리가 여러 번이면 마지막 것이다
- 파일이 없거나 꼴이 다르거나 자리가 안 맞으면 그 자리를 답에 싣지 않는다. 다른 자리의 까닭을 대신 내지 않는다. 답은 200이다
- 답에 `Cache-Control: no-store`를 붙인다. 색인 · 디스크 · 로그 · 서버 메모리에 까닭을 남기지 않는다
- 화면의 스키마(`shared/api/schemas.ts`)에 새 답과 `call`을 더한다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 세션 파일의 줄을 읽는 길은 `session-log.ts`의 것을 같이 쓴다

## Acceptance Criteria

- `verify.typecheck` · `bunx eslint apps packages` · `verify.build` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 진짜 기록에서 까닭 열 줄을 대화 기록과 글자로 견준다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-reasons/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
