# Step 1: rule-texts-and-places

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」에서 규칙 기록 줄과 모르는 키를 다룬 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5 · R-16 · 「경계 · 의존 방향」
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told
- .claude/rules/typescript.md: contract-no-explicit-any · contract-any-reason · contract-validate-at-edge · contract-type-or-interface(권함) · contract-null-in-type(권함)
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/sources/rule-log.ts` · `apps/playback/server/src/sources/rule-files.ts`와 짝 테스트 · `apps/playback/server/src/sources/log-lines.ts`

## 의도

- 수용 조건 AC-5와 AC-4의 상세가 쓸 두 값을 기록과 규칙 파일에서 읽는다: 어긴 자리와 규칙의 글

## 작업

- `Judgment`에 `where: string | null`을 더한다. 기록의 `where` 칸이다. 글자가 아니거나 없으면 `null`이고, 그 까닭으로 줄을 깨진 줄로 세지 않는다
- `RepoRules["rules"][number]`에 `text: string | null`을 더한다
  - 본문의 규칙 줄이면 `**[id]**`와 바로 뒤의 표시(`(권함)` · `(사람)`)를 뺀 그 줄의 글이다. 앞뒤 빈칸은 뺀다
  - 파일 머리의 `enforced`에 적힌 규칙이면 그 항목의 `text` 칸이다. 없으면 `null`이다
- 규칙 줄의 글은 화면에만 보낸다. 서버 로그에 쓰지 않는다
- 가린 샘플(판정 줄): `{"t":"2026-12-01T11:00:00+09:00","repo":"sample-repo","session":"sess-0001","at":"구현","source":"agent","call":"agent-sample-01","nth":1,"branch":"feature/sample","rule":"sample-rule-id","result":"어김","where":"sample.ts:1"}`
- 가린 샘플(규칙 줄): `- **[sample-rule]** (권함) 표는 한 곳에서 센다. 안 그러면 수가 어긋난다`
- 예상 냄새: `primitive_obsession` 없음: 자리와 글은 화면에 그대로 보일 뿐 서버가 쪼개 쓰지 않는다

## Acceptance Criteria

- `verify.typecheck` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
  - 어김 줄의 자리를 낸다. 자리가 없는 줄도 판정으로 센다
  - 기록에 모르는 키가 있어도 판정과 실림 줄을 센다
  - 본문의 규칙과 머리의 규칙이 저마다 글을 낸다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE 「경계 · 의존 방향」과 걸리는 규칙에 견준다
3. 결과는 검증 세션이 `phases/rules-be/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 코드 · 시험 자료 · 커밋에 넣지 않는다.
