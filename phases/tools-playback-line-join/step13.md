# Step 13: judged-rules

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/frontend.md의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 줄 · .claude/rules/design.md의 「오류와 알림을 어디에 보이나」 줄
- .claude/rules/react-components.md · .claude/rules/hooks.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/web/src/pages/timeline/`의 `ui/timeline-shell/timeline-shell.tsx` · `ui/timeline-page/timeline-page.tsx` · `ui/work-reasons-button/work-reasons-button.tsx` · `ui/block-chain/block-chain.tsx` · `ui/day-rows/day-rows.tsx` · `ui/stage-lanes/stage-lanes.tsx` · `ui/project-day/project-day.tsx` · `model/failure-reason.ts` · `model/action-spans.ts` · `model/tick-clock.ts`
- `apps/playback/web/src/widgets/app-shell/`의 `ui/app-shell/app-shell.tsx` · `ui/project-rail/project-rail.tsx`

## 의도

규칙 판정에서 고치지 않고 둔 줄을 만든 쪽이 아닌 눈으로 다시 봤다. 까닭이 틀린 것을 고친다.

- fail-boundary: 읽은 폴더의 상태를 받지 못하면 까닭과 「다시 시도」를 보인다. 프로젝트 목록을 다시 받다 실패해도 「다시 시도」를 보인다. 프론트 장부는 「실패는 모두 다시 시도할 수 있다」고 정했다
- style-no-outer-margin: 껍데기의 옆 여백을 지우는 클래스가 세 파일에 되풀이된다
- comment-hidden-only: 코드가 하는 일을 다시 말하는 주석 셋

## 작업

- 상태의 띠는 `읽은 폴더를 받지 못했다. <까닭>`이고 「다시 시도」가 상태를 다시 받는다. 까닭은 `failureReason`을 쓴다. 받지 못했을 때 옆 칸의 폴더 단추 자리에 받는 중인 뼈대를 남기지 않고 비운다
- 앞의 목록을 보이는 띠의 글은 그대로 두고 「다시 시도」가 프로젝트 목록을 다시 받는다
- 껍데기의 옆 여백을 지우는 클래스를 한 곳에 둔다. 껍데기의 여백(`px-4 wide:px-6`)과 짝이라는 것이 드러나는 자리에 둔다. 세 곳의 모습은 바뀌지 않는다
- `BlockChain`의 prop `action`을 `blockedAction`으로 바꾸고 주석을 지운다. `outerSpan`의 첫 문장과 `tickClock`의 주석을 지운다. 비어 있으면 `null`이라는 말은 타입에 보이므로 같이 지운다
- 바꾸지 않는 것: 상태를 `useSuspenseQuery`로 읽지 않는 것. 상태가 늦거나 실패해도 타임라인은 보여야 한다
- 멈춤: 프론트 장부나 디자인 장부의 「멈춤」에 걸리면 멈추고 알린다
- 예상 냄새: `inconsistent_failures`(실패마다 다시 시도의 모양이 다름) · `duplicated_code`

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
