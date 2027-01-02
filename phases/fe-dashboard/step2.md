# Step 2: show-totals

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-3, AC-13, AC-27, AC-30, AC-38, AC-42
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「요약의 답」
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
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-pr1-720.dc.html · .claude/design/canvas/Dashboard-pick-loading.dc.html · .claude/design/canvas/Dashboard-pick-loading-720.dc.html · .claude/design/canvas/Dashboard-pick-error.dc.html · .claude/design/canvas/Dashboard-pick-error-folder.dc.html · .claude/design/canvas/Dashboard-pick-stale.dc.html · .claude/design/canvas/Dashboard-pick-norules.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다
- apps/playback/web/src/entities/day/api/day-queries.ts · apps/playback/web/src/entities/day/model/use-change-events.ts · apps/playback/web/src/pages/works/ui/works-page(기간을 바꾸고 다시 받는 법) · apps/playback/web/src/shared/ui의 async-boundary · message · notice-band · skeleton · no-value

## 의도

- 채우는 수용 조건: AC-13 · AC-27 · AC-42, AC-3 · AC-30 · AC-38의 위 칸 몫

## 작업

- `dayQueries.dashboard(days, day)`: 키는 `dayQueries.all()` 아래다. 둘째 칸은 글자가 아니라 객체로 둔다. 글자면 이름이 같은 프로젝트의 키와 겹친다. 주소에 날이 없으면 `lastDay`를 보내지 않고, 머리의 기간은 받은 답의 끝 날(받기 전에는 `listedDay`)로 쓴다. `useOpenedDay`는 쓰지 않는다. 마지막으로 일한 날이 나와 「오늘까지」가 아니다.
- 목록과 요약은 서로 기대지 않는다. 화면에서 `usePrefetchQuery`로 나란히 부른다.
- 위 칸과 카드는 답 하나를 쓴다. `AsyncBoundary`도 하나만 둔다. 같이 기다리는 경계가 둘이면 React가 답이 올 때까지 둘을 번갈아 다시 그린다.
- 프로젝트를 추가하거나 빼면 요약의 답도 같이 무효화된다
- 기간을 바꾸면 뼈대를 보인다. 이미 받은 기간이면 그 값을 보이고 다시 받는다. 기록이 바뀌어 다시 받는 동안에는 앞의 값을 둔다
- 「바뀌었다」 알림을 듣는다. 어느 프로젝트의 것이든 요약의 답을 무효화한다. 듣는 연결은 탭마다 하나다
- 위 칸 셋을 그린다: 작업한 프로젝트 · 판정된 규칙 · 규칙 준수율. 준수율에는 지킴 / (지킴 + 위반)과 프로젝트의 수를 같이 쓴다. 합이 5보다 작으면 비율 대신 분수를 쓴다
- 비율과 분수를 정하는 계산은 `pages/dashboard/model/rate-words.ts`에 둔다. 카드도 이것을 쓴다
- 규칙 기록이 기간의 처음보다 늦게 시작됐으면 준수율 옆에 「12-20부터」를 쓴다. 하루에는 쓰지 않는다
- 까닭마다의 글은 브리프의 전이표 그대로다: 「기록 없음」 · 「집계 중」 · 「못 읽음」. 0을 쓰지 않는다
- 받지 못하면 「대시보드를 불러오지 못했어요」, 세션 기록의 폴더를 못 읽었으면 「세션 기록 폴더를 읽지 못했어요」다. 앞의 값이 있으면 그대로 두고 띠를 보인다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `duplicated_source_of_truth`: 합계를 화면에서 다시 더하지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 처음 받을 때의 뼈대는 위 칸과 카드에만 있다. 활동 그래프의 뼈대는 없다. 보드 `loading`에는 있지만 다음 PR의 것이다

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
