# Step 1: hook-log-cells

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-180 · AC-181 · 「상황별 동작」의 「지운 훅의 줄이 옛 기록에 있다」 · 「새 칸을 아는 도구가 그 칸이 없는 옛 훅 기록 줄을 읽는다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-16 · R-20
- apps/playback/server/src/sources/hook-log.ts와 그 테스트 · apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/routes.ts의 `readLogs`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-180 가운데 훅 기록과 거절 줄, AC-181 가운데 더 있는 칸. 지운 훅이 먼저 볼 것에 오르지 않게 하고, 새 칸이 단계의 정본이 되게 한다

## 작업

- `HookLine`에 `call` · `branch` · `stage` · `stageBy` · `mainRepo` · `track`을 더한다. 타입은 `string | null`이고 빈 칸과 없는 칸은 `null`이다. `track`의 「모름」도 `null`이다. `KNOWN_CELLS`는 14다. `stage`는 기록의 글자 그대로 두고 여기서 뜻을 정하지 않는다
- `apps/playback/server/src/sources/removed-hooks.ts`: 지운 훅의 이름 목록(지금은 `whole-read` 하나)과 `withoutRemovedHooks({ ruleLog, hookLog })`. 돌려주는 것은 뺀 두 기록과 뺀 거절의 부른 번호 묶음 `removedCalls`다. 거절 줄은 `hook` 칸이 그 이름이거나, `hook`이 없고 규칙 값이 그 이름이거나 `<이름>/`로 시작하면 뺀다. 같은 파일에 `isRemovedBlock(text)`를 둔다: 부른 번호가 없는 막힌 결과의 글이 `[<이름>] 막음:`으로 시작하는지 본다. 글 가운데 인용된 것은 세지 않는다
- `readLogs`가 읽은 뒤 이 함수를 한 번 지난다. 다른 자리에서 이름을 견주지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `shotgun_surgery`: 지운 훅의 이름은 이 파일 밖에 쓰지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
