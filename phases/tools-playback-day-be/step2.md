# Step 2: session-events

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-164 · AC-166 · 「상황별 동작」의 「같은 도구 호출이 요청 사본 줄에도 실려 있다」 · 「맡긴 에이전트의 기록 파일을 읽지 못했다」 · 「서브에이전트의 정보 파일을 읽을 수 없다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-7 · R-8 · 「읽는 기록」의 세션 기록 줄
- apps/playback/server/src/sources/session-log.ts와 그 테스트 · apps/playback/server/src/sources/file-memory.ts · apps/playback/server/src/model/scenes.ts(이 타입을 쓰는 곳)
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-164의 재료(에이전트 줄의 호출만 센다)와 AC-166의 재료(못 읽은 파일의 수). 행동을 작업과 프로젝트로 묶을 값을 같이 추린다

## 작업

- `SessionEvent`의 `call`에 `branch: string | null` · `folder: string | null` · `targetName: string | null`을 더한다. `folder`는 그 줄의 `cwd`다. `targetName`은 도구에 준 값의 `file_path` · `notebook_path` · `path` 가운데 있는 것의 파일 이름만이다. 셸 명령에서는 뽑지 않고 `null`이다. 명령 원문과 경로 전체는 담지 않는다
- `user`에 `branch` · `folder`를 더한다. 뜻은 사람이 친 지시의 때다
- `readDelegatingCall(agentFile: string): Promise<string | null>`: 기록 파일 옆의 `<이름>.meta.json`에서 `toolUseId`만 읽는다. 없거나 못 읽으면 `null`이다. 다른 칸은 담지 않는다
- 같은 부른 번호가 한 파일에 두 번 나오면 앞의 것 하나만 남긴다
- 가린 샘플: 호출 줄은 `{"type":"assistant","sessionId":"sess-0001","cwd":"/work/sample-repo","gitBranch":"feature/a","timestamp":"2026-12-01T01:00:00.000Z","message":{"id":"msg_1","content":[{"type":"tool_use","id":"toolu_1","name":"Edit","input":{"file_path":"/work/sample-repo/a.ts"}}]}}`
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `long_function`: 줄 하나를 행동으로 바꾸는 함수와 대상 이름을 뽑는 함수를 가른다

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
