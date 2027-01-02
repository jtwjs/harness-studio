# Step 1: draw-activity

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-32, AC-39, AC-43, AC-45, AC-47
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「불변 규칙」의 R-1, R-4, R-10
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
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-pr1-720.dc.html · .claude/design/canvas/Dashboard-pick-1d.dc.html · .claude/design/canvas/Dashboard-pick-30d.dc.html · .claude/design/canvas/Dashboard-pick-one.dc.html · .claude/design/canvas/Dashboard-pick-many.dc.html · .claude/design/canvas/Dashboard-pick-unread.dc.html · .claude/design/canvas/Dashboard-pick-counting.dc.html · .claude/design/canvas/Dashboard-pick-empty.dc.html · .claude/design/canvas/Dashboard-pick-since.dc.html · .claude/design/canvas/Dashboard-pick-since-720.dc.html · .claude/design/canvas/Dashboard-pick-since-dark.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다
- apps/playback/web/src/entities/day/model/period.ts · apps/playback/web/src/entities/day/ui/period-plot · apps/playback/web/src/pages/dashboard

## 의도

- 채우는 수용 조건: AC-32 · AC-39 · AC-43의 활동 몫 · AC-45 · AC-47

## 작업

시작 조건: 이 작업의 앞 PR(#32)이 main에 머지됐다. 채워졌다.

- 위 칸과 카드 사이에 「활동」을 둔다. 막대는 `totals.bars`, 선은 프로젝트마다의 `slots`를 `slotsPerBar`씩 더한 것이다
- 기간에 행동이 있는 프로젝트가 하나도 없으면 `totals.bars`가 빈 배열이다. 일부를 못 읽고 나머지는 기록이 없을 때도 같다. 막대의 수는 `bars`의 길이가 아니라 `slotStarts`와 `slotsPerBar`로 안다
- 하루 24 · 7일 7 · 30일 30칸이다. 30일은 가장 많은 날에만 수를 쓰고 날짜는 5칸마다, 720에서는 7칸마다 쓴다
- 기간에 기록이 있는 프로젝트가 하나도 없으면 활동의 자리에 지금 `project-cards.tsx`에 있는 「이 기간의 기록이 없어요」 칸을 보인다. 그 칸을 활동으로 옮기고 두 번 두지 않는다
- 받는 동안의 뼈대(`dashboard-frame.tsx`)에 활동의 자리를 더한다
- 이름표는 짧은 선 · 이름 · 행동의 수다. 회색인 프로젝트는 「그 밖 N」 하나로 묶고 선도 회색 하나로 합친다
- 프로젝트가 하나면 그 색의 막대만 그리고 선을 긋지 않는다
- `firstActionAt`보다 앞서 끝난 칸은 기록 없음이다. 회색 짧은 막대를 두고 선을 긋지 않는다. 머리에 하루는 첫 기록의 때, 나머지는 날을 쓴다
- 못 읽은 프로젝트는 선을 긋지 않고 머리에 이름과 「빠짐」을 쓴다. 집계 중이면 「세션 기록을 집계하고 있어요」와 막대 · %, 「끝나면 저절로 나와요」다. %는 `/api/status`의 `index`에 있는 읽은 파일과 모든 파일의 수로 낸다. 모든 파일이 0이면 %를 쓰지 않는다
- 같은 값의 표를 낭독기에 준다
- 테스트가 찾는 이름: 칸은 `region` 「활동」, 이름표는 `list` 「프로젝트별 행동」, 낭독기의 표는 `table` 「칸마다의 행동」(첫 칸의 이름은 7일과 30일이 「날」, 하루가 「시간」이고 그다음이 「합계」와 이름표의 차례다)
- 이름표와 표에는 기간에 행동이 있는 프로젝트만 둔다. 고른 기간이 기록을 읽은 날에 끝나면 머리에 「12-30은 13:52까지」처럼 읽은 때를 쓴다
- 세로 눈금은 다섯이고 `countTicks(가장 많은 칸의 수)`가 준다
- 좌표와 눈금의 계산은 `pages/dashboard/model/activity-plot.ts`에 둔다. 차트 라이브러리를 더하지 않는다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `duplicated_code`: 눈금을 정하는 함수가 이미 있으면 그것을 쓴다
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
