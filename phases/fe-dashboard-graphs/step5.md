# Step 5: fix-reviewed

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/testing.md · .claude/rules/testing-fe.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/dashboard/model/activity-plot.ts · 짝 테스트
- apps/playback/web/src/pages/dashboard/ui/activity-plot/activity-plot.tsx

## 의도

- 코드 리뷰의 지적 둘(cd8e1ea-1 · cd8e1ea-2)을 고친다. 센 칸이 하나뿐이면 선을 이을 점이 하나라 프로젝트의 선이 안 보인다. 하루를 0시대에 열거나, 기록을 시작한 첫날에 30일을 열면 생긴다

## 작업

- `activityPlot`이 `hasDots`를 돌려준다. 7일이거나 센 칸이 하나뿐이면 참이다. `ActivityPlot`은 `days`로 가르지 않고 이 값을 쓴다
- 그 밖의 모습은 바꾸지 않는다
- 그림의 규칙을 보는 테스트는 검증 세션이 더했다(`activity-plot.test.ts` · `activity-words.test.ts` · `card-graph.test.ts`)
- 예상 냄새: 없음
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
