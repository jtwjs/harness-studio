# Step 7: draw-check-marks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-7 · AC-8 · AC-10 · AC-11 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「상세 설계」의 「자리」 · 「글」 · 「상태 관리 규약」
- .claude/rules/frontend.md: 「언어」 · .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 — 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only · scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any · contract-validate-at-edge · contract-type-or-interface · contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · contract-generated-types · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model · react-arrow · react-named-handler · react-callbacks-last · react-one-folder · react-folder-index · react-300-lines · react-a11y · react-no-raw-html · style-tokens · style-cn · style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order · state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/bundle.md: bundle-keep-limit. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md: test-per-criterion · test-behavior-only · test-one-place · test-name-layers · test-it-only · test-beside-target. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing-fe.md: test-query-by-role · msw-function-per-case · msw-no-global-default. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/ui/check-mark/check-mark.tsx · index.ts(새 폴더)
- apps/playback/web/src/pages/timeline/ui/stage-board/stage-board.tsx
- apps/playback/web/src/pages/timeline/ui/block-mark/block-mark.tsx(본)
- apps/playback/web/src/shared/ui/tooltip/tooltip.tsx
- apps/playback/web/src/app/app.timeline-checks.test.tsx
- apps/playback/web/src/app/app.timeline-pinch.test.tsx
- apps/playback/web/src/pages/timeline/model/use-kept-shapes.ts
- .claude/design/DESIGN.md: 「막힘 표시」 · 「바닥과 단계 칸」 · 「간격과 모서리」. 토큰은 apps/playback/web/src/app/styles/index.css

## 의도

- 채우는 수용 조건: AC-7 · AC-8 · AC-10 · AC-11 — 표시를 그리고, 올리면 까닭을 보이고, 누르면 부른 행동을 연다

## 작업

- `CheckMark({ check, onSelect })`를 만든다. 꼴과 누르는 칸은 ARCHITECTURE 「자리」의 것이다. 흐린 색은 `dim:`으로 준다
- 풍선의 글은 `model/check-words.ts`가 정하고 부품은 그리기만 한다. 단계와 행동의 이름에는 「추정」을 붙인다
- 바깥 요소에 `data-keep-shape`를 달고 가로 중심점을 표시의 가운데로 준다. `block-mark`가 단 꼴을 그대로 따른다. 네모 · 옆의 이름 · 묶음의 수가 모두 그 요소 안에 있어야 한다. 밖에 두는 것이 있으면 거기에도 단다
- 핀치 테스트는 통과 · 건너뜀 · 막힘의 네모와 이름과 수를 하나씩 이름으로 찾아, 핀치하는 동안 제 폭인지 본다. 속성을 빼면 저마다 실패해야 한다. 자리는 `app.timeline-pinch.test.tsx`이고 검증 세션이 쓴다
- `data-work`와 `data-dim`을 `block-mark`처럼 단다
- 그리는 차례는 훅 막힘 · 통과와 건너뜀 · 게이트 막힘이다. 통과를 훅 막힘보다 먼저 그리면 통과의 누르는 칸을 훅 막힘이 덮는다
- 오류는 건너뜀과 같은 모양이고, 풍선에 「오류 · 검사하지 못했다」라고 쓴다. 오류가 든 묶음은 통과의 모양으로 그리지 않는다
- 건너뜀의 끊긴 테는 SVG로 그리고 색은 토큰 클래스로 준다
- 멈춤: `frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다. 까닭과 이름은 기록의 글이라 글자로만 그린다
- 예상 냄새:
  - duplicated_code: 두 곳(`block-mark` · `made-mark`)까지는 그대로 두되, 단추와 풍선의 꼴이 셋째로 같아지면 공통 부분만 부품으로 뺀다
  - flag_driven_generality: 공통으로 뺄 때 장치마다의 갈래를 받지 않는다

## Acceptance Criteria

- `bun run format:check` · `bun run lint` · `bun run typecheck` 통과. 린트가 git이 무시하는 `.claude/reports/`의 오류만 내면 그 사실을 적고 `bunx eslint . --ignore-pattern ".claude/reports/**"`로 본다
- `bun run test` 통과 — 검증 세션이 판정한다
- `bun run build` 통과

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md 「불변 규칙」 · 「경계 · 의존 방향」과 위 규칙에 견준다
3. 결과는 검증 세션이 `index.json`에 적는다: 성공 `completed` + `summary` · 판정 상한을 넘으면 `error` + `error_message` · 못 정하면 `blocked` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 실제 기록 · 로컬 경로를 파일과 커밋에 넣지 않는다
