# Step 12: parallel-and-running

## 읽어야 할 파일

- CLAUDE.md
- docs/system/timeline.md
- docs/plans/playback-first-2026-12-29/PRD.md의 AC-26 · AC-175와 「상황별 동작」의 「한 메시지가 도구 여럿을 한 번에 불렀다」
- .claude/design/DESIGN.md의 「타임라인」에서 「행동을 잇는 선」과 「도는 중」 줄
- .claude/rules/frontend.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/web/src/pages/timeline/`의 `model/action-links.ts` · `model/agent-pairs.ts` · `model/action-spans.ts` · `model/action-facts.ts` · `model/board-blocks.ts` · `model/board-seams.ts` · `model/board-scene.ts` · `model/board-frame.ts` · `config/timeline.ts` · `ui/stage-board/stage-board.tsx`

## 의도

- AC-26: 한 메시지에서 같이 부른 행동끼리는 앞뒤로 잇지 않는다. 앞에서 갈라져 나온 것으로 보인다. 지금은 셋을 한 줄로 잇는다
- AC-175: 도는 작업을 처음 열면 「도는 중」 글까지 화면에 든다. 지금은 글이 오른쪽 밖으로 잘린다

## 작업

- 잇는 법은 승인된 그림을 따른다. 앞의 행동 · 맡긴 행동 · 지시에서 같은 메시지의 행동 모두로 선이 하나씩 가고, 다음 메시지로는 그 가운데 마지막 행동에서만 간다. 다시 모으는 선은 긋지 않는다
- 같은 메시지인지는 `message`로 본다. 에이전트가 다르면 `message`가 같아도 따로 본다
- 도는 작업을 폭에 맞출 때 「도는 중」의 폭을 오른쪽에 남긴다. 이어짐 칸의 폭을 남기는 길(`sides`)을 같이 쓰고, 둘 다 있으면 넓은 쪽이다. 글의 폭은 이미 있는 값(`RUNNING_TEXT_X`)을 쓰고 새로 적지 않는다. 「이 작업의 때에 맞춤」도 같은 결과다
- 바꾸지 않는 것: 네모의 폭과 줄, 상세의 「다음 행동까지」, 막힘을 잇는 선, 지시가 선을 끊는 것, 처음 여는 범위의 때
- docs/system/timeline.md에 잇는 법이나 남기는 폭을 적은 줄이 틀려지면 같이 고친다
- 멈춤: 프론트 장부 「멈춤」에 걸리거나 위의 「바꾸지 않는 것」이 바뀌어야 하면 멈추고 알린다
- 예상 냄새: `duplicated_code`(메시지로 묶는 계산을 두 번 씀)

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
