# Step 2: line-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- apps/playback/server/fixtures/records.ts · apps/playback/server/fixtures/day-records.ts
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-10 · AC-60 · AC-185 · AC-188 · AC-189
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 굳히는 자료: 새 답이 쓰는 줄이 든 만든 기록. 수용 조건은 맡지 않는다

## 작업

- `day-records.ts`의 하루에 더한다: 한 작업에 성공한 커밋 명령 둘과 PR을 만든 명령 하나, 실패한 커밋 명령 하나, 구현을 판정해 난 위반 둘(트랙 없이 브랜치만 있다), 어느 작업의 브랜치도 아닌 위반 하나, 단계 줄마다의 할 일과 이유(한 단계는 이틀에 걸쳐 두 번), 이유가 「이유 없음」인 줄 하나
- 전날과 이틀 전에도 그 작업의 행동을 둔다. 가운데에 행동이 없는 날을 하루 둔다
- PR 명령의 결과에는 `toolUseResult.gitOperation`을 넣는다. 가린 샘플: `{"gitOperation":{"pr":{"action":"created","number":7,"url":"https://example.com/pr/7"}}}`. 커밋의 결과에는 대개 이 칸이 없다. 하나에만 `{"gitOperation":{"commit":{"branch":"feature/a","kind":"committed","sha":"0000000"}}}`를 넣는다
- 있던 행동의 번호 · 때 · 수는 바꾸지 않는다. 바꿔야 하면 멈추고 검증 세션에 알린다. 새 줄 때문에 수가 바뀌는 있던 테스트는 검증 세션이 고친다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `duplicated_code`: 있는 만드는 함수에 칸만 더하고 새로 만들지 않는다
- `tdd: false`: 시험 자료다. 스펙 phase라 수용 조건을 맡지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
