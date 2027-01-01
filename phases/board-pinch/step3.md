# Step 3: pinch-on-map-and-keys

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-11 · AC-17 · AC-22 · AC-31
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「핀치의 차례」 · 「Cmd와 + −」 · 「불변 규칙」의 R-4 · R-9
- docs/plans/timeline-reason-2027-01-01/ADR.md: 핀치의 확대
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model, fail-boundary, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-effect-event, hook-stable-deps, hook-one-concern, state-server-in-query
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-model-not-ui, contract-generated-types, fsd-one-component, react-folder-outside
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- apps/playback/web/src/pages/timeline/ui/mini-map/mini-map.tsx · lib/map-layout.ts · model/use-board-drag.ts · ui/moving-board/moving-board.tsx
- 지켜야 할 옛 테스트: apps/playback/web/src/app/app.timeline.test.tsx의 작은 지도 · 「화살표를 Alt · Ctrl · Meta와 같이 누른 경우」

## 의도

- 채우는 수용 조건: AC-11, AC-17, AC-22, AC-31. 끌어서 옮기는 자리 둘과 키가 같은 길이를 바꾼다

## 작업

- `ui/mini-map/` · `model/use-board-drag.ts`: 창 안에서 시작한 핀치만 받고, 받는 동안은 지도 전체에서 듣는다. 창 밖에서 시작한 핀치는 막지 않는다. 붙들 때와 자리는 ARCHITECTURE 「핀치의 차례」대로 정한다
- 바닥이나 작은 지도의 창에 초점이 있을 때 Cmd와 `+` · `=` · `-`를 받는다. 기본 동작을 막고 막대의 한 눈금만큼 바꾼다. 끝에서도 막는다. `0`은 받지 않는다. 화살표는 지금처럼 Cmd와 같이 누르면 무시한다
- 예상 냄새
  - duplicated_code: 바닥과 창이 키를 가르는 계산을 같이 쓴다
  - flag_driven_generality: 바닥과 지도를 참 · 거짓 인자로 가르지 않고, 붙들 때와 자리를 내는 계산을 넘긴다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/board-pinch/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- Cmd와 + −를 브라우저가 먼저 가져가 막을 수 없으면 덧대지 않고 알린다
