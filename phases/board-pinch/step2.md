# Step 2: pinch-on-floor

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「상황별 동작」 · 「비기능」 · 「수용 조건」의 AC-10 · AC-12 · AC-13 · AC-23 · AC-26 ~ AC-30 · AC-34
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「핀치의 차례」 · 「상태 관리 규약」 · 「불변 규칙」의 R-4 · R-5 · R-6 · R-9 · 「코드 지도」의 화면: 확대
- docs/plans/timeline-reason-2027-01-01/ADR.md: 핀치의 확대
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model, fail-boundary, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-effect-event, hook-stable-deps, hook-one-concern, state-server-in-query
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-model-not-ui, contract-generated-types, fsd-one-component, react-folder-outside
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- apps/playback/web/src/pages/timeline/model/use-board-drag.ts · model/board-frame.ts · model/use-follow-end.ts · model/use-kept-length.ts
- apps/playback/web/src/pages/timeline/ui/moving-board/moving-board.tsx · ui/stage-board/stage-board.tsx · ui/zoom-control/zoom-control.tsx · ui/work-picker/
- 지켜야 할 옛 테스트: apps/playback/web/src/app/app.timeline.test.tsx의 끌기 · 옆으로 구르기 · 「5분을 보다가 넓히고 좁히고 하루에 맞춘 경우」 · 「화살표를 Alt · Ctrl · Meta와 같이 누른 경우」

## 의도

- 채우는 수용 조건: AC-10, AC-12, AC-13, AC-23, AC-26, AC-27, AC-28, AC-29, AC-30, AC-34. 타임라인 위의 핀치가 브라우저가 아니라 타임라인을 바꾼다

## 작업

- `model/use-board-drag.ts`: 휠 사건에서 `ctrlKey`가 켜진 것을 먼저 막고 핀치로 다룬다. 차례는 ARCHITECTURE 「핀치의 차례」다
  - `onRedraw`와 `onSettle`은 가운데의 때가 아니라 보는 범위(`TimelineView`)를 넘긴다
  - 움직임을 끝내는 길은 하나다. 기다리던 멎음도 거기서 없앤다
- `ui/stage-board/` · `model/board-frame.ts`: 끌어 옮긴 값이 길이도 갖는다. 주소의 때나 길이가 바뀌면 버리고 주소를 따른다
- `ui/moving-board/`: 막대와 작업 고르기에 움직이는 보는 범위를 넘긴다. 바닥의 네모(`children`)는 다시 그리지 않는다. 때의 눈금과 바닥의 그림에 같은 늘리기를 건다. 늘리는 기준점은 바닥의 가운데다
- 막대 · 단추 · 키 · 작업 고르기 · 지도 누르기는 움직이는 보는 범위에서 시작한다
- 손가락 자리는 바닥의 왼쪽 끝(`getBoundingClientRect().left`)과 `frame.viewX`로 구한다. 시험 환경에서는 `getBoundingClientRect().width`가 0이다
- `lib/view-window.ts`의 `shiftX`를 지운다
- 예상 냄새
  - leftover_code: `shiftX`와 안 쓰는 `centerMs`만의 길을 지운다
  - large_class: `use-board-drag.ts`나 `stage-board.tsx`가 300줄을 넘어 더 길어지면 핀치의 차례를 훅 하나로 뺀다
  - mutable_data: 움직이는 값은 이 훅만 바꾼다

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
- 핀치의 배율을 상태로 따로 두지 않는다. 처음 문제에 없던 장치나 예외가 둘째로 필요해 보이면 멈추고 알린다
