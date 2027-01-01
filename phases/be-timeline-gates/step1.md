# Step 1: read-gate-lines

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-1 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「게이트 줄 읽기」 · 「불변 규칙」의 R-2
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/hook-log.ts
- apps/playback/server/src/sources/hook-log.test.ts

## 의도

- 채우는 수용 조건: AC-1 — 게이트 줄의 때 · 결과 · 까닭을 읽는다

## 작업

- `GateLine` 타입과 `HookLog.gateLines`를 더한다. 꼴은 ARCHITECTURE의 것이다
- `parseLine`이 버리던 걸린 시간 칸을 읽는다. 비었거나 수가 아니면 0이다
- 출처가 `gate`인 줄만 `gateLines`에 담는다. 시험 줄은 뺀다. `lines`와 `outsideLines`의 값은 바뀌지 않는다
- 차례는 파일의 차례 그대로다. 때로 세우는 일은 `linkChecks`가 한다
- 옛 테스트: `hook-log.test.ts`에서 빈 로그의 꼴 전체를 단언하는 줄에 `gateLines: []`를 더한다. 게이트 줄 둘의 수를 세는 테스트는 그대로 통과해야 한다. 테스트 파일은 검증 세션이 넘기기 전에 커밋한다. 구현 세션은 고치지 않는다
- 가린 샘플(칸은 탭으로 나눈다. 차례는 때 · 레포 · 이름 · 결과 · 걸린 ms · 까닭 · 세션 · 부른 번호 · 출처): `2026-12-01T00:10:00+09:00 ⇥ sample-repo ⇥ tests-pass ⇥ blocked ⇥ 4200 ⇥ failed ⇥ sess-1 ⇥ ⇥ gate`
- 예상 냄새:
  - primitive_obsession: 결과는 글자가 아니라 이미 있는 `HookOutcome`으로 담는다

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
