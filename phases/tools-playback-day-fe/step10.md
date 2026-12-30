# Step 10: session-places

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-197 · 「상황별 동작」의 「세션이 시작한 폴더가 지워졌다」와 그 아래 줄
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 `GET /api/session-places`
- apps/playback/web/src/widgets/app-shell/ui/folder-dialog · apps/playback/web/src/widgets/app-shell/ui/folder-list · apps/playback/web/src/entities/day/api
- .claude/rules/frontend.md · .claude/rules/design.md · .claude/design/DESIGN.md · .claude/rules/react-components.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-197. 빠진 기록이 있고 그것이 옛 일이라는 것을 사용자가 스스로 안다

## 작업

- 시작 조건: 서버의 `session-places` step이 트랙 브랜치에 합쳐졌고, 이 브랜치가 그것을 받았다
- `apps/playback/web/src/entities/day/api/`에 `dayQueries.places()`를 더한다. 「읽은 폴더」 창을 열었을 때만 부른다. 옆 메뉴와 본문은 이 답을 기다리지 않는다
- 창의 폴더 목록 아래에 둘을 둔다: 짐작해 합친 세션의 수(프로젝트의 이름마다)와 「추정」, 뺀 세션의 수 · 행동의 수 · 가장 최근 날. 둘 다 없으면 그 자리를 두지 않는다
- 글: 짐작한 것은 「추정」이 든 제목 아래에 프로젝트마다 목록의 한 줄로 「<이름> 세션 12」를 쓴다. 이름은 답의 `project`를 프로젝트 목록의 `key`에서 찾아 쓴다. 뺀 것은 「세션 3 · 행동 40 · 마지막 2026-11-20」으로 쓰고, 어느 프로젝트인지 모른다는 제목을 붙인다. `lastDay`가 `null`이면 「마지막」을 뺀다
- 받지 못하면 그 자리에만 까닭과 「다시 시도」를 보인다. 폴더 목록은 그대로다
- 멈춤: .claude/rules/frontend.md: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. .claude/rules/design.md: 없음
- 예상 냄새: `feature_envy`: 껍데기는 받은 값을 그리기만 하고, 부르는 일은 `pages/timeline`이 한다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-fe/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
