# Step 5: parent-spacing

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/react-components.md: style-no-outer-margin, style-cn, style-tokens
- .claude/rules/design.md: 배치와 화면 폭의 묶음
- .claude/design/DESIGN.md: 간격을 적은 절
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 부모의 배치: `apps/playback/web/src/widgets/app-shell/ui/app-shell/app-shell.tsx` · `apps/playback/web/src/pages/timeline/ui/moving-board/moving-board.tsx` · `ui/waiting-day/waiting-day.tsx` · `ui/day-section/day-section.tsx` · `ui/timeline-page/timeline-page.tsx`

## 의도

- 채우는 수용 조건: 없음. 간격은 부모가 정하게 옮긴다. 화면의 모습은 바뀌지 않는다
- `tdd: false`의 까닭: 배치만 바뀐다. 클래스 이름을 단언하는 테스트는 쓰지 않는다(`test-query-by-role`). 모습은 step 6이 앞뒤 그림으로 견준다

## 작업

- `apps/playback/web/src/shared/ui/message/message.tsx:9`: `page`의 안쪽 상자에서 `mx-auto`를 뺀다. 가운데에 두는 일은 그 상자를 감싼 틀(`frame`)의 배치가 맡는다. 넓이 한도 `max-w-110`과 좁은 창에서 폭을 다 쓰는 것은 그대로다
- `apps/playback/web/src/pages/timeline/ui/map-place/map-place.tsx:4`: `@one-row:ml-auto`를 뺀다. 오른쪽에 붙이는 일은 `day-rows.tsx`의 아래 칸이 맡는다. 글이 왼쪽에 있을 때와 없을 때 모두 지도가 오른쪽 끝에 있어야 한다
- `ui/stage-lanes/stage-lanes.tsx:40`과 `ui/project-day/project-day.tsx:139`: `-mb-3`을 뺀다. 이것이 지우던 것은 둘이다: 껍데기 본문의 아래 여백, `DayFrame` 격자에서 바닥과 아래 칸 사이의 틈
  - 껍데기: 본문의 `py-3`을 `pt-3`으로 바꾼다. 지금 이 껍데기를 쓰는 화면은 타임라인과 `pages/parts`의 견본뿐이다. 아래 여백이 필요한 화면은 자기가 준다
  - 격자: `DayRows`에서 바닥과 아래 칸을 한 칸(`flex flex-col`)으로 묶어 틈이 생기지 않게 한다. 바닥이 남는 높이를 다 쓰고 아래 칸이 화면 아래에 붙는 것은 그대로다
- `SHELL_BLEED`(`-mx-4 wide:-mx-6`)는 이 step에서 고치지 않는다. 껍데기의 폭을 다 쓰려고 정한 값이고, 사용자가 고치기로 한 자리에 없다
- 색 · 간격의 값은 바꾸지 않는다. 새 임의 값을 만들지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: flag_driven_generality: 껍데기에 여백을 켜고 끄는 속성을 더하지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `bun run build` 통과
- `grep -rnE "mx-auto|-mb-3|:ml-auto" apps/playback/web/src/shared/ui/message apps/playback/web/src/pages/timeline/ui/map-place apps/playback/web/src/pages/timeline/ui/stage-lanes apps/playback/web/src/pages/timeline/ui/project-day`가 0줄이다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/playback-fixes/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋되는 파일과 커밋 메시지에 넣지 않는다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
