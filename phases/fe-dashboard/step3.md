# Step 3: show-project-cards

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-1, AC-2, AC-3, AC-31, AC-38, AC-43, AC-45, AC-50
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「불변 규칙」의 R-1, R-3, R-10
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
- 「작업: 대시보드」 탭의 보드: .claude/design/canvas/Dashboard-pick-pr1.dc.html · .claude/design/canvas/Dashboard-pick-pr1-720.dc.html · .claude/design/canvas/Dashboard-pick-one.dc.html · .claude/design/canvas/Dashboard-pick-many.dc.html · .claude/design/canvas/Dashboard-pick-many-720.dc.html · .claude/design/canvas/Dashboard-pick-unread.dc.html · .claude/design/canvas/Dashboard-pick-unread-720.dc.html · .claude/design/canvas/Dashboard-pick-unread-dark.dc.html · .claude/design/canvas/Dashboard-pick-empty.dc.html · .claude/design/canvas/Dashboard-pick-counting.dc.html · .claude/design/canvas/Dashboard-pick-since.dc.html. 점선 칸(질문함 · 끝낸 일 · 도는 작업)과 일의 종류의 비율은 만들지 않는다
- apps/playback/web/src/app/styles/index.css의 `--color-project-1` ~ `6` · apps/playback/web/src/widgets/app-shell/model/screen-tabs.ts의 `screenLink` · apps/playback/web/src/entities/day/ui/device-mark

## 의도

- 채우는 수용 조건: AC-1 · AC-2 · AC-3 · AC-31 · AC-38의 카드 몫 · AC-43의 카드 몫 · AC-45의 카드 몫 · AC-50

## 작업

- 카드: 이름 앞의 프로젝트 색 선 · 이름 · 마지막 행동의 때 · 마지막 작업 · 활동한 날 · 작업 · 위반 · 행동의 수 · 규칙 준수율 · 가장 많이 위반한 규칙. 활동 그래프와 카드의 작은 그래프는 다음 PR이 넣는다. 보드에는 있지만 만들지 않는다
- 1440에서 한 줄에 넷, 720에서 둘이다
- 색은 `colorIndex`로 토큰을 고르는 함수 하나(`entities/day/config/project-colors.ts`)에서 온다. `null`이면 회색이다. 새 토큰을 더하지 않는다
- 하루에는 활동한 날을 쓰지 않는다. 기준 브랜치의 작업은 「기준 브랜치에서 한 일」, 브랜치가 없으면 「브랜치 없이 한 일」이다
- 기간에 기록이 없으면 이름 · 마지막 때 · 「이 기간의 기록 없음」만 둔다. 기록이 한 번도 없으면 「기록 없음」만 둔다. 하네스가 없으면 준수율의 자리에 「하네스 없음」이다
- 못 읽은 카드에는 행동의 자리에 「못 읽음」 · 「세션 기록 2개를 읽지 못했어요」 · 「다시 시도」를 둔다. 수는 답의 `files`다. 준수율은 그대로 보인다
- 못 읽은 카드와 집계 중인 카드에는 마지막 때와 마지막 작업을 두지 않는다. 그림과 다르다. 누르면 날 없이 그 프로젝트의 타임라인이 열린다
- 카드를 누르면 고른 기간에 마지막으로 행동한 날의 타임라인이 열린다. 기간에 행동이 없으면 마지막 행동의 날, 기록이 없으면 그 프로젝트의 빈 타임라인이다. 링크는 이름에만 걸고 카드 전체를 누를 수 있게 늘린다
- 모든 카드에 기록이 없으면 카드 위에 「이 기간의 기록이 없어요」와 기간을 바꾸라는 안내를 둔다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `repeated_switches`: 까닭을 글로 바꾸는 일은 `model`의 한 곳에 둔다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-web' typecheck` 통과(`verify.typecheck` 가운데 화면 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 그래프의 자리가 없다. 위 칸 바로 아래에 카드가 온다. 「활동」 제목 · 빈 상자 · 「준비 중」 같은 안내 글 · 뼈대가 어느 상태에도 없고, 카드 안에도 그래프의 빈 칸이 없다. 검증 세션이 화면으로 본다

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
