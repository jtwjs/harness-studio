# Step 6: activity

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-23 · AC-32 · 「상황별 동작」의 「날짜 띠의 날이」로 시작하는 줄 · 「결정」의 날짜 띠의 「활동」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 activity 줄 · 「불변 규칙」의 R-3 · R-4 · R-7
- apps/playback/server/src/model/day.ts의 `createBlockersOf` · `dayRangeOf` · apps/playback/server/src/day-routes.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-32의 서버 쪽, AC-23의 「기록 없음」

## 작업

- `apps/playback/server/src/model/activity.ts`: `buildActivity({ project, lastDay, calls, firstCallMs, denies, hookLines, isCounting })`: `Omit<ActivityResponse, "measured">`. 순수 함수다. `calls`는 이 프로젝트의 `{ call, atMs }[]`(부른 번호가 겹치지 않는다), `firstCallMs`는 모든 프로젝트의 가장 이른 행동의 때이고 하나도 없으면 `null`, `isCounting`은 전체 색인이 끝나지 않았다는 것이다
- 모든 프로젝트의 가장 이른 때는 행동을 다 꺼내지 않고 색인에 물어 얻는다
- 경로 `GET /api/projects/<프로젝트>/activity/<YYYY-MM-DD>`. 그 날로 끝나는 30일을 이른 날부터 낸다. 날의 꼴이 틀리면 `bad-request`, 프로젝트가 없으면 `not-found`다
- 행동은 부른 번호마다 한 번 센다. 하루의 답과 같은 날을 부르면 `actions`의 길이와 같아야 한다. 막은 수는 하루의 `blocks`를 더한 것과 같은 함수로 센다
- 가장 오래된 세션 기록의 첫 행동(모든 프로젝트)보다 앞의 날은 행동이 `no-record`다. 거절 기록의 첫 줄보다 앞의 날은 막은 수가 `no-record`다. 그 뒤로 행동이 없는 날은 0이다. 첫 행동이나 첫 줄이 있는 날은 센다. 전체 색인이 끝나지 않았으면 어느 날이든 두 수가 모두 `counting`이다. 그때는 색인이 끝나기를 기다리지 않고 바로 답한다
- `firstDay`는 이 프로젝트의 첫 행동의 날이다. 행동이 없거나 `counting`이면 `null`이다. 화면이 앞으로 더 갈 수 있는지를 이것으로 안다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `data_clumps`: 날의 처음과 끝은 `dayRangeOf`의 값을 쓴다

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
