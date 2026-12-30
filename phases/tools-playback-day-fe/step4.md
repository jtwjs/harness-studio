# Step 4: view-window

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-175 · AC-177 · AC-178 · 「상황별 동작」의 「타임라인을 처음 연다」 · 「작업을 골랐다」
- .claude/design/DESIGN.md: 「타임라인」의 「위의 줄」 · 「확대와 작은 지도」
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · .claude/rules/frontend.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-178의 계산, AC-175 · AC-177의 계산. 처음 여는 자리와 확대를 화면과 떼어 정한다

## 작업

- `apps/playback/web/src/pages/timeline/lib/view-window.ts`: 보이는 창은 가운데의 때와 1분의 폭으로 나타낸다. `zoomIn` · `zoomOut` · `fitDay` · `fitWork` · `panBy(dx)` · `clampWindow`. 확대는 가운데의 때를 지킨다. 가장 넓힌 것은 1분, 가장 좁힌 것은 하루 전체다. 단계는 정한 길이의 목록(1분 · 2분 · 5분 · 10분 · 30분 · 1시간 · 2시간 · 하루)이다
- `apps/playback/web/src/pages/timeline/model/first-view.ts`: `firstView(day)`: 마지막으로 어긋난 작업과 그 마지막 또 막힌 행동(없으면 마지막 막힌 행동)의 자리. 어긋난 작업이 없으면 마지막 작업과 그 마지막 행동이다. 길이는 5분이다
- `apps/playback/web/src/pages/timeline/model/count-day.ts`: `countDay(day, workKey | null)`: 받은 목록에서 고른 작업의 행동만 골라 단계마다의 행동 수와 막힘 수, 훅 막음의 합을 낸다. 막힘인지 · 어느 단계인지 · 어긋났는지는 서버의 값을 그대로 쓰고 다시 정하지 않는다(R-3)
- 멈춤: .claude/rules/frontend.md: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. .claude/rules/design.md: 없음
- 예상 냄새: `duplicated_source_of_truth`: 보이는 길이는 1분의 폭에서 구하고 따로 들지 않는다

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
