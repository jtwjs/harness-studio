# Step 5: mark-works-in-timeline

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 표식이 든 줄 · 「수용 조건」의 AC-26
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」
- .claude/rules/bundle.md: bundle-lazy-heavy, bundle-check-chunks, bundle-keep-limit. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-thin-route, fsd-widget-no-router, dep-model-not-ui, contract-generated-types, fsd-kebab-case, fsd-slice-names, fsd-one-component, dep-down-only, dep-no-sibling-slice, dep-no-cycle, dep-public-api. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-no-lifecycle, hook-named-by-purpose, hook-extract-when, hook-effect-event, hook-stable-deps, hook-patch-one-schema, hook-one-concern, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-optimistic-rollback, state-parallel-requests, state-server-decides, state-place-ladder, state-url-history, state-store-place, state-store-selector, state-cross-domain, hook-rules-basic. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, state-copy-update, react-no-habit-memo, fail-boundary, fail-boundary-places, fail-auth-upward, fail-catch-in-handler, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-folder-outside, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin, style-variants, style-no-apply, form-schema-in-model, form-server-error, form-submit-once, calc-render-pure, calc-no-derived-effect. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 캔버스 받기: `$(claude-harness root)/skills/sdd/references/design-brief.md` §4 · 계획 때 버전 1798865672-8e1b. 받은 보드의 `git hash-object` 값이 아래와 다르면 구현하지 않고 검증 세션에 알린다
- .claude/design/canvas/의 `Pick2-menu.dc.html`(`7ba53ec21f4fea791bd36ab50d0f0e66962ec80c`) · 뷰포트 1440과 720
- 스타일 정본: .claude/rules/design.md · .claude/design/design-system-map.md에 적힌 토큰 파일 · .claude/design/DESIGN.md · .claude/design/brief.md의 이 기능 절
- 승인된 그림(사용자, 2027-01-02): 지휘에 보낸 `5-long-mark.jpg` · apps/playback/web/src/shared/ui/tooltip · apps/playback/web/src/pages/parts/ · 옛 테스트: app.timeline.test.tsx · pages/timeline/model/day-works.test.ts

## 의도

- 채우는 수용 조건: AC-26의 타임라인 몫. 작업 고르기의 목록에 표식을 붙인다

## 작업

고칠 파일: `apps/playback/web/src/entities/day/ui/app-marks/app-marks.tsx` · `apps/playback/web/src/entities/day/ui/app-marks/index.ts` · `apps/playback/web/src/entities/day/index.ts` · `apps/playback/web/src/pages/timeline/model/day-works.ts` · `apps/playback/web/src/pages/timeline/ui/work-picker/work-picker.tsx` · `apps/playback/web/src/pages/parts/ui/parts-page/parts-page.tsx`

- `AppMarks`는 표식 둘까지를 한 줄에 둔다: 다른 앱 · 「커밋 전」이나 「앱 아직 모름」. 모양은 얇은 테두리의 작은 칸이고 색은 토큰만 쓴다. 상태가 여럿이라 부품 페이지(`pages/parts`)에도 더한다
- 앱 셋 이상이면 「store 외 1개도 바꿈」이다. 올리거나 초점을 두면 다른 앱의 이름을 모두 보인다. 지금의 `Tooltip`을 쓴다. 화면을 읽어 주는 도구에는 늘 모든 이름을 준다
- 자리는 이름 바로 아래 줄이다. 이름 · 「어긋남」 · 시각을 가리거나 밀어내지 않는다. 표식이 없는 줄의 높이는 그대로다
- 목록을 연 단추(고른 작업의 이름)에는 표식을 두지 않는다
- 「전체」에서는 `appNote`가 `null`이라 아무것도 그리지 않는다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `lazy_element`: 표식 하나하나를 컴포넌트로 나누지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
