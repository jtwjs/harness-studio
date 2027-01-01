# Step 9: explain-check-marks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/timeline-gates-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-7 · 「상황별 동작」
- docs/plans/timeline-gates-2027-01-02/ARCHITECTURE.md: 「코드 지도」의 `legend` 줄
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
- apps/playback/web/src/pages/timeline/config/legend.ts
- apps/playback/web/src/pages/timeline/ui/legend-entry/legend-entry.tsx
- apps/playback/web/src/pages/timeline/ui/board-legend/board-legend.tsx
- apps/playback/web/src/pages/timeline/ui/timeline-shell/timeline-shell.tsx
- apps/playback/web/src/app/app.works.test.tsx
- .claude/design/DESIGN.md: 「막힘 표시」 · 「바닥과 단계 칸」 · 「간격과 모서리」. 토큰은 apps/playback/web/src/app/styles/index.css

## 의도

- 채우는 수용 조건: AC-7 — 표시의 모양을 화면 안에서 읽을 수 있다

## 작업

- 읽는 법에 「게이트 막힘」 · 「게이트 통과」 · 「게이트 건너뜀」 · 「게이트 오류」를 더한다. 표시는 `CheckMark`와 같은 그림을 쓴다
- 바닥의 범례에는 막힘과 통과만 폭이 될 때 둔다. 나머지는 키 조작 창에만 둔다
- `timeline-shell.tsx`의 「게이트의 막음은 아직 세지 않는다」를 지운다. `works-shell.tsx`와 장치 화면의 같은 글은 참이라 그대로 둔다
- 옛 테스트: `app.works.test.tsx`의 「타임라인의 창에서도 게이트를 세지 않는다고 읽는다」를 표시를 읽는 법이 보인다는 단언으로 바꾼다. 작업 화면의 단언은 그대로다. 테스트 파일은 검증 세션이 넘기기 전에 커밋한다. 구현 세션은 고치지 않는다
- 예상 냄새:
  - duplicated_code: 표시의 그림을 범례와 바닥에서 두 번 그리지 않는다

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
