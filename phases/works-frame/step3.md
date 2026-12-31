# Step 3: retry-focus

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-158
- .claude/rules/design.md: 「옮기지 않은 옛 결정」의 「창을 닫을 때」
- .claude/rules/react-components.md: react-actions-outside, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, fsd-shared-no-domain, fsd-page-assembles, fsd-one-component, fsd-helper-same-file, dep-model-not-ui
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-query-key-factory, state-url-history, state-server-decides, state-parallel-requests
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/web/src/shared/ui/async-boundary/async-boundary.tsx` · `apps/playback/web/src/shared/ui/retry-note/` · `apps/playback/web/src/widgets/project-shell/`의 `LoadFailure`

## 의도

- 채우는 수용 조건: AC-158의 「다시 시도」. 지금은 누른 단추가 사라지면 초점이 문서의 맨 위로 간다. 키로 쓰는 사람이 보던 자리를 잃는다

## 작업

- `AsyncBoundary`: 「다시 시도」로 되돌린 뒤 초점이 갈 곳을 잃었으면(`document.activeElement`가 `body`) 되살아난 내용의 자리로 초점을 보낸다. 다시 실패하면 새 「다시 시도」 단추로 보낸다. 사용자가 그사이 다른 곳으로 옮겼으면 건드리지 않는다
- 초점을 받는 자리는 경계가 그리는 `tabIndex={-1}`의 감싸개 하나다. 배치를 바꾸지 않게 `display: contents`를 쓰지 말고(초점을 못 받는다) 경계마다 자리가 필요한 곳에만 준다. 훅은 `shared/model`에 둔다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: .claude/rules/frontend.md: 「남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다」
- 예상 냄새: flag_driven_generality: 경계에 모드를 더하지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-frame/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
