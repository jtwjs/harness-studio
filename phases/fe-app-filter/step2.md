# Step 2: pick-app-in-menu

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「앱이 둘 이상이다」 · 「앱 하나를 고른다」 · 「레포에 앱이 하나이거나 없다」 · 「수용 조건」의 AC-16, AC-28
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「앱 가르기 (셋째 PR부터)」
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
- apps/playback/web/src/widgets/app-shell/ui/rail-item/rail-item.tsx · 옛 테스트(검증 세션이 고침): app.side-menu.test.tsx · app.timeline.test.tsx · app.works.test.tsx · app.devices.test.tsx

## 의도

- 채우는 수용 조건: AC-16 · AC-28. 넓힌 메뉴에서 앱을 고르고, 세 화면이 그 앱으로 묻는다
- 파일이 많은 까닭: 주소의 값 하나가 메뉴 · 제목 · 탭 · 세 화면의 물음에 같이 닿는다. 나누면 메뉴는 앱을 가리키는데 수는 「전체」인 중간 상태가 생긴다

## 작업

고칠 파일: `apps/playback/web/src/widgets/app-shell/ui/app-rows/app-rows.tsx` · `apps/playback/web/src/widgets/app-shell/ui/app-rows/index.ts` · `apps/playback/web/src/widgets/app-shell/ui/project-rail/project-rail.tsx` · `apps/playback/web/src/widgets/app-shell/ui/app-shell/app-shell.tsx` · `apps/playback/web/src/widgets/app-shell/ui/project-shell/project-shell.tsx` · `apps/playback/web/src/widgets/app-shell/model/added-projects.ts` · `apps/playback/web/src/widgets/app-shell/model/shell-link.ts` · `apps/playback/web/src/widgets/app-shell/model/screen-tabs.ts` · `apps/playback/web/src/widgets/app-shell/model/use-shell-projects.ts` · `apps/playback/web/src/pages/timeline/model/timeline-search.ts` · `apps/playback/web/src/pages/timeline/model/use-timeline-address.ts` · `apps/playback/web/src/pages/timeline/model/use-opened-view.ts` · `apps/playback/web/src/pages/timeline/model/use-day-strip.ts` · `apps/playback/web/src/pages/timeline/model/use-day-counts.ts` · `apps/playback/web/src/pages/timeline/model/use-selected-action.ts` · `apps/playback/web/src/pages/timeline/ui/timeline-shell/timeline-shell.tsx` · `apps/playback/web/src/pages/timeline/ui/day-section/day-section.tsx` · `apps/playback/web/src/pages/works/model/works-search.ts` · `apps/playback/web/src/pages/works/model/use-works-address.ts` · `apps/playback/web/src/pages/works/model/use-selected-work.ts` · `apps/playback/web/src/pages/works/model/timeline-links.ts` · `apps/playback/web/src/pages/works/ui/works-shell/works-shell.tsx` · `apps/playback/web/src/pages/works/ui/works-page/works-page.tsx` · `apps/playback/web/src/pages/works/ui/opened-works/opened-works.tsx` · `apps/playback/web/src/pages/works/ui/works-section/works-section.tsx` · `apps/playback/web/src/pages/devices/model/devices-search.ts` · `apps/playback/web/src/pages/devices/model/use-devices-address.ts` · `apps/playback/web/src/pages/devices/model/use-received-list.ts` · `apps/playback/web/src/pages/devices/ui/devices-shell/devices-shell.tsx` · `apps/playback/web/src/pages/devices/ui/opened-devices/opened-devices.tsx` · `apps/playback/web/src/pages/devices/ui/devices-section/devices-section.tsx` · `apps/playback/web/src/pages/devices/ui/hook-detail/hook-detail.tsx` · `apps/playback/web/src/pages/devices/ui/rule-detail/rule-detail.tsx`

- 주소: 세 화면의 검색 값에 `app`을 더한다. 꼴이 틀리면(빈 글자) 없는 것으로 본다
- 메뉴의 앱은 먼저 프로젝트 목록의 `apps`로 그리고, 연 프로젝트의 `apps(project)` 답이 오면 그 전체로 바꾼다. 둘째 답을 기다리느라 메뉴를 비우지 않는다. 둘째 답이 실패하면 목록의 것을 그대로 둔다
- 연 프로젝트의 줄 아래에 앱들과 「공통」을 둔다. 앱이 둘 이상일 때만이다. 차례는 서버가 준 그대로이고 「공통」이 맨 끝이다. 접는 단추는 없다. Harness와 대시보드에는 없다
- 프로젝트 줄이 「전체」다. 앱을 고른 동안 프로젝트 줄을 누르면 앱을 뺀 주소로 간다
- 앱을 바꾸면 지금 주소를 갈아 끼운다(`replace`). 화면 · 날 · 기간은 그대로 두고, 고른 작업 · 행동 · 장치는 뺀다
- 탭을 옮기면 앱을 들고 간다. 다른 프로젝트로 가면 앱을 뺀다
- 화면 제목은 「shop-web / admin」이다. 고른 줄에는 `aria-current="page"`를 준다
- 작업의 상세와 [장치]의 장면에서 타임라인으로 가는 링크도 앱을 들고 간다
- `widgets`는 라우터를 부르지 않는다. 주소와 누름은 지금처럼 화면의 껍데기가 콜백으로 준다
- 앱의 수가 프로젝트마다 다르니 메뉴의 높이가 넘치면 지금의 메뉴 스크롤을 쓴다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `long_parameter_list`: 앱의 목록 · 고른 앱 · 누름을 묶음 하나로 넘긴다
- 예상 냄새: `repeated_switches`: 「전체」 · 앱 · 「공통」의 갈래를 화면마다 만들지 않는다. 주소의 값 하나로 다룬다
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
