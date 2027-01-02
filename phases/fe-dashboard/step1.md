# Step 1: open-dashboard-first

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-27
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「첫 주소와 메뉴 (첫째 PR)」 · 「상태 관리 규약」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-page-assembles, fsd-thin-route, fsd-generated-routes, fsd-widget-no-router, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-stable-deps, state-server-in-query, state-query-key-factory, state-url-history, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「주소에 담을 상태」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」. .claude/design/design-system-map.md에 적힌 토큰 파일. .claude/design/DESIGN.md. .claude/design/brief.md의 「대시보드 전이표」와 「기간마다 다른 것」. 첫 파일을 쓰기 전에 읽는다
- 캔버스 받기: `$(claude-harness root)/skills/sdd/references/design-brief.md` §4 · 계획 때 버전 1798869883-201c
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-pr1-720.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다
- apps/playback/web/src/routes/_timeline.tsx · _timeline.index.tsx · _timeline.p.$project.timeline.tsx · apps/playback/web/src/pages/works/model/works-search.ts · apps/playback/web/src/widgets/app-shell/ui/project-rail · apps/playback/web/src/widgets/app-shell/index.ts
- 옛 테스트: 첫 주소에서 타임라인을 기대하는 것. 찾을 글자는 `openAt("/")`와 `_timeline`, 범위는 `apps/playback/web/src/`

## 의도

- 채우는 수용 조건: AC-27의 주소 몫. 앱을 열면 대시보드가 나오고, 다른 화면에서 메뉴로 돌아온다

## 작업

- 라우트: `/`는 `DashboardPage`, `/p/$project/timeline`은 혼자 선다. 경로 없는 부모 `_timeline`을 지운다. `routeTree.gen.ts`는 라우터 플러그인이 다시 만든다
- 프로젝트를 고르지 않은 타임라인을 그리던 코드를 지운다. 추가한 프로젝트가 없을 때의 안내는 대시보드가 보인다
- 새 폴더 `apps/playback/web/src/pages/dashboard`: `model/dashboard-search.ts`의 `parseDashboardSearch`가 `days`와 `day`를 읽는다. 없거나 틀리면 `undefined`이고 화면은 7일로 본다
- 기간은 `PeriodPicker`를 그대로 쓴다. 누르면 지금 주소를 갈아 끼운다
- `ProjectRail`의 맨 위에 「대시보드」를 둔다. 줄어든 메뉴에서는 `PlaybackLogo`이고 낭독기의 이름은 「대시보드」다. 위젯은 주소를 모르고 `onDashboardOpen`으로 알린다. 다른 세 화면도 이 콜백을 잇는다
- `/devices`(Harness)가 이미 프로젝트를 고르지 않은 화면이다. 그 길을 같이 쓴다. `ProjectShell` · `AppShell` · `ProjectRail`의 `isHarness`를 `overview?: "dashboard" | "harness"`로, `useShellProjects`의 `isHarness`를 `isOverview`로 바꾼다. 참 · 거짓을 하나 더 두지 않는다. 대시보드의 제목은 「대시보드」이고 탭은 없다
- 본문은 `ProjectListGate` 안에 둔다. 추가한 것이 없을 때 · 목록을 못 읽었을 때의 화면은 거기서 그대로 온다. 처음 고르는 화면에서 추가하면 대시보드가 열린다
- 이 step의 본문은 빈 자리다. 다음 step이 채운다
- 검증 세션이 넘기기 전에 커밋하는 것: 첫 주소를 바꾼 옛 테스트(`app.first-pick.test.tsx` · `app.test.tsx`), 첫 주소에서 타임라인을 기대하는 E2E(`apps/playback/web/e2e/specs/project-pick.spec.ts`), `prepareApp`의 기본 답, 대시보드의 MSW 핸들러(`apps/playback/web/src/entities/day/api/dashboard.msw.ts`)
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `leftover_code`: 프로젝트를 고르지 않은 타임라인의 코드와 테스트를 남기지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `bun run build` 통과(`verify.build`)

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
