# Step 6: rest-when-hidden

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/web/src/entities/day/model/use-change-events.ts
- apps/playback/web/src/shared/api/query-client.ts
- apps/playback/web/src/pages/timeline/ui/opened-project/opened-project.tsx · ui/project-day/project-day.tsx · model/use-today.ts
- .claude/rules/frontend.md · .claude/rules/fsd.md · .claude/rules/hooks.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 새 수용 조건은 맡지 않는다. 붙인 화면에서 찾은 것 둘을 고친다

## 작업

- 가려진 탭: 탭이 가려지면 듣기를 끊는다. 다시 이으려고 기다리던 것도 멈춘다. 돌아오면 다시 듣고, 이어진 뒤에 그 사이의 것을 한 번 받는다. 서버는 듣는 화면이 없으면 기록을 보지 않는다
- 가려진 채 열린 탭도 듣지 않는다. 보일 때 듣기 시작한다
- 창으로 돌아올 때 다시 받는 일(`query-client.ts`)은 그대로 둔다. 이어지기 전에 받은 것이라, 이어진 뒤에 한 번 더 받아야 그 사이의 변화가 빠지지 않는다
- 이 고침은 `use-change-events.ts` 한 파일이다. 두 파일을 넘으면 멈추고 알린다
- 연 날: 주소에 날이 없으면 그 프로젝트를 처음 연 때의 마지막 날을 지킨다. 목록을 다시 받아 마지막 날이 바뀌어도 연 날은 그대로다. 새 날은 날짜 띠에서 연다 (지휘 확인)
- 상세와 하루가 같은 날을 본다. 연 날을 정하는 곳은 하나다
- 일한 적이 없던 프로젝트에 첫 날이 생기면 그 날을 연다. 프로젝트를 바꾸면 그 프로젝트의 마지막 날을 연다
- 멈춤: 프론트 장부 「멈춤」에 걸리면 멈추고 알린다
- 예상 냄새: `duplicated_source_of_truth`(연 날을 두 곳에서 정한다)

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
