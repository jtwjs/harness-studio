# Step 10: session-places

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-196 · 「상황별 동작」의 「세션이 시작한 폴더가 지워졌다」와 그 아래 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1 · R-8 · 「화면이 부르는 경로」의 `GET /api/session-places`
- apps/playback/server/src/model/projects.ts · apps/playback/server/src/day-routes.ts · apps/playback/server/src/routes.ts와 그 테스트
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-196, AC-197의 서버 쪽. 지워진 작업 폴더마다 프로젝트가 하나씩 생기지 않게 한다. 넷째 step의 「그 폴더를 따로 한 프로젝트로 둔다. 비슷한 이름으로 합치지 않는다」를 바꾼다

## 작업

- `contract.ts`에 `SessionPlacesResponse`를 더한다. 있던 꼴은 바꾸지 않는다: `guessed: { project: string; sessions: number }[]`(`project`는 `ProjectRow`의 `key`다), `unknown: { sessions: number; actions: number; lastDay: string | null }`, `measured: Measured`
- `model/projects.ts`의 `placeSessions(sessions, home): Map<string, { project: string; guessed: boolean } | null>`. `StartedSession`에 `folderExists: boolean`이 든다. 찾지 못한 세션은 `null`이고 시험 세션은 없다. 찾는 차례와 조건은 PRD의 그 줄을 따른다
- `day-routes.ts`가 폴더가 남아 있는지를 본다. 프로젝트의 목록과 하루는 `null`인 세션을 쓰지 않는다
- `GET /api/session-places`: 모르는 세션의 행동은 맡긴 에이전트의 파일까지 읽어 세고, 부른 번호가 같은 것은 하나로 센다. 다시 부를 때 바뀌지 않은 파일을 또 읽지 않는다. 이 기억은 다른 경로의 것과 따로 둔다
- 세션 기록 폴더를 읽지 못하면 0이 아니라 `unreadable`(500)이다. 폴더의 경로와 이름은 답과 로그에 싣지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `large_class`: `day-routes.ts`가 길어지면 세션을 놓는 일을 파일로 뺀다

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
