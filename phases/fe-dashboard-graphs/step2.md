# Step 2: draw-card-graph

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-39, AC-45, AC-47
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」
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
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-pr1-720.dc.html · .claude/design/canvas/Dashboard-pick-1d.dc.html · .claude/design/canvas/Dashboard-pick-30d.dc.html · .claude/design/canvas/Dashboard-pick-since.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다
- apps/playback/web/src/pages/dashboard의 카드와 `activity-plot.ts` · apps/playback/web/src/shared/ui/trend-bars

## 의도

- 채우는 수용 조건: AC-39 · AC-45 · AC-47의 카드 몫. 프로젝트마다 언제 일했는지 카드에서 본다

## 작업

- 카드의 행동 아래에 세로 막대의 작은 그래프를 둔다. 칸은 `slots` 그대로다: 24 · 168 · 30
- 머리는 「시간마다」나 「날마다」와 「가장 많은 때 N」(30일은 「가장 많은 날 N」)이다. 카드의 나머지 칸은 머지된 대로 둔다. 7일은 아래에 요일을 쓰고, 행동이 없는 요일은 옅게 쓴다. 옅은 글자도 바탕과 4.5:1을 넘는다
- 잰 때 뒤의 칸은 바닥의 선을 점선으로 둔다
- 첫 기록보다 앞선 칸은 활동과 같은 법으로 가른다
- 낭독기에는 합과 가장 많은 때를 글로 준다. 그래프는 `img`이고 이름은 「<프로젝트>의 행동 수. 합 120, 가장 많은 때 90」이다. 30일은 「가장 많은 날 90」이다
- 못 읽음 · 집계 중 · 기록 없음인 카드에는 그래프를 그리지 않는다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `flag_driven_generality`: `TrendBars`가 이 꼴에 맞지 않으면 억지로 합치지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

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
