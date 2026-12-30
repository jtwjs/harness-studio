# Step 7: work-stages

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-182 · AC-185 · 「상황별 동작」의 「작업 기록의 할 일이」로 시작하는 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 stages 줄 · 「불변 규칙」의 R-12 · R-15
- apps/playback/server/src/sources/work-log.ts · apps/playback/server/src/model/works.ts · apps/playback/server/src/model/action-stages.ts의 단계 글자 표 · apps/playback/server/src/day-routes.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-185의 서버 쪽. 고른 작업이 어느 날들에 걸쳤고 단계마다 무엇을 왜 했는지다

## 작업

- 경로 `GET /api/projects/<프로젝트>/works/<작업>/stages`. 작업은 `DayWork.key`의 글자다. 이 프로젝트에 그 작업의 행동이 없으면 `not-found`다
- `apps/playback/server/src/model/work-stages.ts`: `buildWorkStages({ project, work, calls, workOf, workOfBranch, notes }): Omit<WorkStagesResponse, "measured"> | null`. 순수 함수다. `calls`는 때의 차례인 `{ call, atMs }[]`, `workOf`와 `workOfBranch`는 `groupWorks`가 낸 것, `notes`는 이 프로젝트의 「단계」 줄이다. 그 작업의 행동이 없으면 `null`이다
- `days`: 그 작업의 행동이 있는 날마다 첫 행동과 마지막 행동을 부른 때다. 날은 이 컴퓨터의 시간대로 가른다. 후보 세션은 훅 기록의 트랙과 색인의 브랜치로 먼저 좁히고, 좁힌 세션의 파일만 읽어 `groupWorks`로 정한다. 프로젝트의 모든 행동을 메모리에 올리지 않는다. 좁히더라도 작업은 하루의 답이 정한 것과 같아야 한다(같은 브랜치에서 일한 다른 세션이 트랙을 정할 수 있다)
- `starts`: 작업 기록의 「단계」 줄 가운데 레포가 본 클론의 이름과 같고 트랙이 그 작업의 것이다. 줄이나 작업에 트랙이 없으면 줄의 브랜치를 `workOfBranch`에 넣어 찾는다. 때의 차례다. 세션으로 묶인 작업은 빈 목록이다. 할 일과 이유는 글자 그대로 낸다. 여섯 단계가 아닌 줄(「단계 밖」과 모르는 글자)은 뺀다
- 단계의 글자를 열쇠로 바꾸는 표는 `action-stages.ts`의 것을 꺼내 같이 쓴다. 할 일과 이유는 색인과 로그에 남기지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `feature_envy`: 작업을 정하는 일은 `works.ts`에 두고 경로는 잇기만 한다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
