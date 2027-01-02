# Step 1: drop-always-zero-counts

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「어느 프로젝트인지 모르는 세션이 있다」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-8
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin, form-submit-once. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「범위」 · 「화면을 넘는 동작」 · 「문구」 · 「옮기지 않은 옛 결정」의 「창을 닫을 때」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · `apps/playback/web/src/app/styles/index.css`(토큰) · .claude/design/brief.md 「화면의 낱말」
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 계획 때 찾은 글자 `noProjectBlocks` · `noProjectViolations` · `noSession` · `leftOut:` · `test: { blocked`이 쓰이는 곳: apps/playback/server/src/contract.ts · rule-records.ts · model/hook-rows.ts · model/rule-rows.ts · apps/playback/web/src/shared/api/schemas.ts · apps/playback/web/src/pages/devices/ui/block-summary · kind-line · apps/playback/web/src/shared/test/rule-samples.ts(검증 세션이 고친다)

## 의도

- 맡는 수용 조건은 없다. 입구에서 거른 뒤에는 늘 0인 수를 걷어 낸다. 남기면 다음 사람이 살아 있는 수로 읽는다
- `tdd: false`인 까닭: 늘 0이라 화면에 안 보이던 것을 지운다. 새로 보이는 동작이 없다

## 작업

- 계약에서 `noProjectBlocks` · `noProjectViolations` · `RuleRow`의 `noSession` · `test`를 지우고, 그것을 세던 서버 코드와 화면의 검사 · 「프로젝트를 모르는 …번은 빠져 있다」 글을 같이 지운다
- `leftOutOfDrift`(브랜치를 모르는 판정)는 살아 있는 수다. 지우지 않는다
- 넘기기 전에 검증 세션이 실제 기록으로 네 수가 0인지 본다(읽기만, 자기 서버와 임시 자료 폴더). 지우기 전에 지어낸 기록에서도 0인지 본다. 0이 아닌 것이 있으면 지우지 않고 검증 세션에 알린다
- 하던 확인: 모르는 세션의 수를 알리던 것 → 고르는 창의 아래 글과 「읽은 폴더」 창
- 서버와 화면을 한 step에 넣은 까닭: 계약의 칸을 지우면 쓰는 곳이 같이 바뀌어야 타입 검사가 지난다
- 이 step에서만 `contract.ts`를 고친다
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `leftover_code`: 이 수만 세던 도움 함수도 쓰는 곳이 없으면 지운다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과(`verify.typecheck`)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `grep -rnE "noProjectBlocks|noProjectViolations|noSession:" apps/playback --include='*.ts' --include='*.tsx' --exclude-dir=node_modules` 0줄. `hook-log.test.ts`의 지역 변수 `noSession`은 다른 것이라 세지 않는다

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
