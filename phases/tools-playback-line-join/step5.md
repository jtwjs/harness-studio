# Step 5: keep-selected-and-next-day

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/web/src/pages/timeline/model/use-kept-length.ts · model/board-frame.ts · ui/stage-board/stage-board.tsx
- apps/playback/web/src/pages/timeline/ui/opened-project/opened-project.tsx · ui/project-day/project-day.tsx · model/use-day-strip.ts
- .claude/design/brief.md: 「상세 칸 열림」 줄
- .claude/rules/frontend.md · .claude/rules/fsd.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 새 수용 조건은 맡지 않는다. 붙인 화면에서 찾은 결함 둘을 고친다

## 작업

- 고른 행동이 숨는다: 1440에서 상세 칸이 열리면 바닥의 폭이 줄고 가운데의 때를 지킨다. 그래서 바닥의 끝에 있던 고른 네모가 화면 밖으로 나간다. 폭이 바뀐 때에 고른 행동이 화면 밖이면 보이는 만큼만 옮긴다. 화면 안이면 보던 때를 그대로 둔다
- 폭이 바뀐 때만 한다. 상세를 연 채 바닥을 끌거나 굴려 고른 행동을 화면 밖으로 보내는 것은 막지 않는다
- 새 날이 안 생긴다: `today`는 목록(`/api/projects`)을 받은 때에서 오고, 목록은 알림으로 다시 받지 않는다. 그래서 열어 둔 채 날이 넘어가면 날짜 띠에 새 날이 없다. 알림으로 다시 받는 하루의 답에 `measured.readAt`이 있다. 둘 가운데 늦은 날을 오늘로 쓴다
- 새 날로 옮겨 하루를 받는 동안에도 오늘이 앞날로 돌아가지 않는다. 주소에 적힌 날은 오늘을 정하는 데 쓰지 않는다(오지 않은 날을 적을 수 있다)
- 날이 넘어가도 연 날을 저절로 바꾸지 않는다
- 멈춤: 프론트 장부 「멈춤」에 걸리면 멈추고 알린다
- 예상 냄새: `duplicated_code`(화면 안인지 재는 셈이 둘이 된다)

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
