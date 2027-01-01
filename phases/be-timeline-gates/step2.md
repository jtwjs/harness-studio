# Step 2: read-background-shells

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-3 · AC-4 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「백그라운드 읽기」 · 「불변 규칙」의 R-5 · R-8
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/session-log.ts
- apps/playback/server/src/sources/session-log.test.ts
- apps/playback/server/src/sources/session-index-store.ts
- apps/playback/server/src/sources/session-index-store.test.ts

## 의도

- 채우는 수용 조건: AC-3 · AC-4 — 백그라운드로 도는 셸 행동이 언제 끝났는지 안다

## 작업

- `SessionEvent`의 `result`에 `background: boolean`을, 새 종류 `{ kind: "background-end"; call: string; atMs: number }`를 더한다
- 읽는 줄의 꼴과 거르는 조건, 가린 샘플은 ARCHITECTURE 「백그라운드 읽기」에 있다
- 색인의 `events` 표에 `background` 칸을 더하고 `EventRow` · `rowOf` · `eventOf` · `NO_COLUMNS` · `addEvent`를 같이 고친다. 두 파일은 모두 `sources`이고, 나누면 색인이 새 종류를 못 담아 중간에 깨진다
- `READER_VERSION`을 1 올린다
- 알림 줄의 글은 번호와 때만 읽고 담지 않는다
- 옛 테스트: `result`의 꼴 전체를 단언하는 줄에 `background: false`를 더한다. `<task-notification`으로 시작하는 글을 사람이 친 글로 세지 않는 테스트는 그대로 통과해야 한다. 테스트 파일은 검증 세션이 넘기기 전에 커밋한다. 구현 세션은 고치지 않는다
- 예상 냄새:
  - leaky_boundary: 알림 글의 꼴은 `session-log.ts` 밖으로 나가지 않는다
  - repeated_switches: 종류를 가르는 자리를 `rowOf`와 `eventOf` 밖에 더하지 않는다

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
