# Step 1: ask-by-app

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱이 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「상태 관리 규약」 · 「앱 가르기 (셋째 PR부터)」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-thin-route, fsd-widget-no-router, dep-model-not-ui, contract-generated-types, fsd-kebab-case, fsd-slice-names, fsd-one-component, dep-down-only, dep-no-sibling-slice, dep-no-cycle, dep-public-api. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, hook-no-lifecycle, hook-named-by-purpose, hook-extract-when, hook-effect-event, hook-stable-deps, hook-patch-one-schema, hook-one-concern, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-optimistic-rollback, state-parallel-requests, state-server-decides, state-place-ladder, state-url-history, state-store-place, state-store-selector, state-cross-domain, hook-rules-basic. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- AC-26의 글 몫이다. 새 계약의 검사, 앱을 넣은 쿼리 열쇠, 표식의 글을 정하는 계산을 한 곳에 둔다. 뒤의 step이 모두 이것을 쓴다

## 작업

고칠 파일: `apps/playback/web/src/shared/api/schemas.ts` · `apps/playback/web/src/shared/api/index.ts` · `apps/playback/web/src/entities/day/api/day-queries.ts` · `apps/playback/web/src/entities/rule/api/rule-queries.ts` · `apps/playback/web/src/entities/day/config/app-words.ts` · `apps/playback/web/src/entities/day/model/app-marks.ts` · `apps/playback/web/src/entities/day/config/day-words.ts` · `apps/playback/web/src/entities/day/index.ts`

- `schemas.ts`에 새 칸과 새 답의 검사를 더한다. 계약 타입은 `shared/api`가 다시 낸다
- `dayQueries.apps(project)`를 더한다. `GET /api/projects/apps`를 부른다. 열쇠는 프로젝트 목록의 열쇠 아래에 둔다
- `day` · `activity` · `period`와 규칙의 `list` · `detail`, 훅의 상세가 `app?: string`을 받는다. 있으면 쿼리 글자와 열쇠에 넣는다. 없으면 지금의 열쇠와 주소가 그대로다
- `entities/day/config/app-words.ts`: 「공통」과 「전체」의 이름, `/`, 「커밋 전」 · 「앱 아직 모름」처럼 바뀌지 않는 낱말만 둔다
- `entities/day/model/app-marks.ts`: `WorkAppNote`로 표식의 글을 정하는 계산 `appMarksOf`다. 짝 테스트가 본다. 다른 앱이 하나면 「store도 바꿈」, 둘 이상이면 「store 외 1개도 바꿈」이다
- `day-words.ts`의 `NO_COUNT_WORDS`에 `not-by-app`을 「앱별로 세지 않음」으로 더한다. 화면은 그 칸을 숨기지만 타입이 모든 까닭을 요구한다
- 옛 테스트(검증 세션이 고침): `entities/day/api/day-queries.test.ts` · `entities/rule/api/rule-queries.test.ts`, MSW `entities/day/api/{day,period}.msw.ts`와 `app/test/open-app.tsx`의 답에 새 칸
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 표식의 글은 여기서만 만든다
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
