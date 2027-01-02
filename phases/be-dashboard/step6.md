# Step 6: answer-dashboard

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-4, AC-5, AC-6, AC-21, AC-22, AC-26, AC-28, AC-29, AC-40, AC-48
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「요청 하나 따라가기」 · 「불변 규칙」의 R-3, R-6, R-8
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/routes.ts(`answerRules` · `periodOf`) · apps/playback/server/src/day-routes.ts의 `stampSessions` · apps/playback/server/src/sources/base-branch.ts · apps/playback/server/src/index-sync.ts · apps/playback/server/src/test/playback.ts

## 의도

- 채우는 수용 조건: AC-4 · AC-5 · AC-6 · AC-21 · AC-22 · AC-26 · AC-28 · AC-29 · AC-40 · AC-48. 요청을 불러 확인한다

## 작업

- 새 파일 `apps/playback/server/src/dashboard-source.ts`: `createDashboardReader(settings)`가 `readDashboard(logs, period)`를 낸다. 색인을 한 번 읽어 앞의 두 `model`에 넘긴다. 기록은 다른 답처럼 `answerMeasured`가 준 `logs`만 쓴다. 기록 파일을 따로 읽지 않는다
- 추가한 프로젝트마다 세션 파일을 `stampSessions`로 찾고, 고른 기간의 처음 뒤에 고친 파일만 `index.refresh`로 맞춘다. 맡긴 에이전트의 파일도 든다. 가장 늦게 고친 세션은 기간 밖이어도 맞춘다. 안 그러면 마지막 행동의 때가 옛것이다
- 맞춘 뒤 `factsOf`가 `null`인 파일이 하나라도 있으면 그 프로젝트는 `unreadable`이고 `files`에 그 수를 낸다. 색인이 `building`이면 모든 프로젝트가 `counting`이고 세지 않는다
- 기준 브랜치는 `readBaseBranches`로 읽는다. 프로젝트의 모든 브랜치는 `index.branchesOf`로 읽는다. [작업] 화면과 같은 법으로 갈래를 합치려면 기간 밖의 앞 이름도 알아야 한다. 지금 있는 작업 묶기(`placeWorks`)는 부르지 않는다. 30일이 느려진다
- 카드의 차례는 서버가 정한다: 마지막 행동이 늦은 것부터, 기록이 없는 것은 끝. 집계 중이면 추가한 차례다
- `days`와 `lastDay`가 없으면 저마다 7일과 오늘이다. 꼴이 틀리면 `bad-request`, 끝 날이 오늘보다 뒤면 다른 답과 같은 법으로 다룬다
- 하네스 설정은 본 클론의 `.claude/harness.json`이 있는지만 본다. 규칙의 이름은 본 클론의 `readRuleFiles`에서 온다
- 답과 로그에 경로 · 커밋 제목 · 세션 번호를 싣지 않는다
- 파일을 못 읽는 테스트는 임시 폴더에서 권한을 거둬 만든다. 끝나면 되돌린다
- 멈춤: 없음
- 예상 냄새: `large_class`: `routes.ts`에는 경로 하나와 부르는 줄만 더한다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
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
