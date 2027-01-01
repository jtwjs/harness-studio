# Step 2: pinch-anywhere-on-map-and-ruler-text

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「상황별 동작」의 핀치 줄, 「수용 조건」의 AC-11 · AC-35 · AC-39 · AC-40
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「핀치의 차례」 · 「Cmd와 + −」 · 「불변 규칙」의 R-4 · R-9
- docs/plans/timeline-reason-2027-01-01/DESIGN-DOC.md: 「9. 열린 질문」의 21번 · 22번
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md · .claude/rules/hooks.md · .claude/rules/fsd.md · .claude/rules/typescript.md
- apps/playback/web/src/pages/timeline/model/use-board-drag.ts · model/board-frame.ts의 `holdOnMap` · lib/stretched-picture.ts · ui/moving-board/moving-board.tsx · ui/time-ruler/time-ruler.tsx · ui/mini-map/mini-map.tsx
- 테스트: apps/playback/web/src/app/app.timeline-pinch.test.tsx

## 의도

- 사용자가 해 보고 둘을 더 정했다. 작은 지도는 어디서 핀치해도 타임라인을 확대한다. 핀치하는 동안 위쪽 시각 줄의 글자는 옆으로 늘어나지 않는다
- 채우는 수용 조건: AC-39, AC-40. AC-40은 글자의 폭을 시험 환경에서 잴 수 없어 검증 세션이 실제 브라우저에서 잰다

## 작업

- 작은 지도: 창 안에서 시작했는지 가리지 않고 핀치를 받는다. 붙드는 때는 지금의 `holdOnMap` 그대로다. 가리킨 때가 바닥에 안 보이면 바닥의 가까운 끝을 붙든다
- 시각 줄: 핀치하는 동안 시각 · 접은 틈의 길이 글 · 이웃한 날의 글자는 자리만 그림을 따라 옮기고, 폭은 제 모양으로 둔다. 접은 틈의 글 상자도 제 폭이다. 글이 없는 접은 틈의 막대와 이웃한 날의 칸 폭은 그림을 따라 늘어나도 된다
- 시각의 자리는 바닥의 같은 때의 세로 눈금과 늘 맞는다
- 바닥의 그림(네모 · 글자 · 동그라미)을 늘리는 것은 바꾸지 않는다
- 핀치의 사건마다 바닥의 네모를 다시 그리지 않는다(R-4). 시각 줄만 가볍게 바꾼다
- `docs/system/timeline.md` 「끌기와 확대」의 틀려진 문장을 고치고, 시각 줄의 글자를 늘리지 않는다는 줄을 더한다. 둘 다 (사용자가 정함)이다
- 구현 커밋의 메시지에 `결정: 작은 지도의 창 밖에서 시작한 핀치는 바닥의 가까운 끝을 붙든다 — 창 안에서 시작한 핀치와 규칙이 같아 창의 가장자리에서 결과가 튀지 않는다. 버린 안: 가리킨 때로 옮긴 뒤 확대한다. (검증 세션)` 한 줄을 넣는다
- 예상 냄새
  - duplicated_code: 그림을 늘리는 값을 두 번 셈하지 않는다
  - leftover_code: 창 안인지 가리는 데만 쓰던 것이 남지 않게 한다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/page-zoom/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- [작업] · [장치] 화면의 동작을 바꾸지 않는다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- 시각 줄을 가볍게 바꿀 수 없으면 덧대지 않고 알린다
