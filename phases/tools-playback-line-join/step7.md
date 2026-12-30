# Step 7: one-block-tooltip

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/web/src/shared/ui/tooltip/tooltip.tsx
- apps/playback/web/src/pages/timeline/ui/action-block/action-block.tsx · ui/stage-board/stage-board.tsx · ui/moving-board/moving-board.tsx · model/use-lit-work.ts
- .claude/rules/frontend.md · .claude/rules/fsd.md · .claude/rules/hooks.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 새 수용 조건은 맡지 않는다. 보이는 동작을 그대로 두고 멈춤을 줄인다

## 작업

- 네모마다 만드는 풍선 부품을 하나로 같이 쓴다. 바쁜 날은 네모가 7,000개를 넘는다. 하루를 한 화면에 놓고 확대를 한 번 바꿀 때 0.74~0.88초가 걸리고, 풍선을 뺀 화면은 0.28~0.50초였다
- 네모의 풍선만 바꾼다. 막힘 표시 · 커밋 표시 · 단추의 풍선은 수가 적어 그대로 둔다
- 풍선이 뜨고 닫힐 때 다른 네모를 다시 그리지 않는다
- 그대로 두는 동작: 올린 뒤 뜨기까지의 틈 · 초점에서는 바로 뜸 · Esc와 누르기로 닫힘 · 네모 밖으로 나가면 닫힘 · 네모가 사라지면 닫힘 · 네모 위 가운데에 뜨고 화면 끝에서는 안으로 밀림 · 네모의 이름과 풍선의 글이 설명으로 붙는 것
- Radix를 쓰는 법은 지금 문서로 확인한다. 새 의존성은 넣지 않는다
- 좁은 네모를 묶거나 그리는 수를 줄이지 않는다. 화면이 바뀌는 일이라 이번 일이 아니다
- 멈춤: 프론트 장부 「멈춤」에 걸리거나, 위의 동작 가운데 지킬 수 없는 것이 있으면 멈추고 알린다
- 예상 냄새: `duplicated_code`(풍선의 모양을 두 곳에 적는다)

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
