# Step 3: keep-stop-names

## 읽어야 할 파일

- CLAUDE.md
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「자리」의 4번과 「옆의 글」 줄
- .claude/rules/code-smells.md · fsd.md · react-components.md · typescript.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/model/board-checks.ts · side-texts.ts · mark-areas.ts · board-scene.ts
- docs/system/timeline.md 5절의 게이트 묶음 · .claude/design/DESIGN.md 「막힘 표시」

## 의도

- 통과 · 건너뜀 · 오류는 막힘의 표시와 글에 자리를 내준다. 지금은 표시와 수만 피해서, 통과가 막힘의 이름 자리에 놓이고 그 이름이 빠진다. 실제 하루를 전과 견줘 찾았다

## 작업

- 통과의 자리를 정할 때 막힘의 이름이 차지하는 칸도 찬 것으로 본다. 훅 막힘의 이름과 게이트 막힘의 이름이 다 든다
- 이름의 칸을 재는 법은 `side-texts.ts`에 있는 것 하나를 쓴다. 같은 식을 두 번 쓰지 않는다
- 행동의 글이나 다른 막힘에 가려 어차피 안 보일 이름은 통과를 막지 않는다
- 훅 막힘과 게이트 막힘의 자리, 이름 사이의 차례는 바꾸지 않는다
- `timeline.md`와 `DESIGN.md`에서 통과가 자리를 내주는 문장이 이름까지 뜻하게 고친다

## Acceptance Criteria

- 테스트: `app.timeline-checks.test.tsx`의 「막힘의 이름이 있는 자리에서 통과가 돈 경우」 둘
- `bun run format:check` · `bun run typecheck` · `bun run build` · `bunx eslint . --ignore-pattern ".claude/reports/**"` 통과

## 금지사항

- hook 우회(`--no-verify`) · 테스트 파일 수정 · 요청 범위 밖 수정 금지
