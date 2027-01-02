# Step 1: match-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「추가한 목록 파일이 깨졌다」 · 「저장하지 못했다」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「API (둘째 PR)」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-no-test-data, dep-model-not-ui, fsd-write-in-features, fsd-shared-no-domain, fsd-page-assembles, fsd-widget-no-router, fsd-slice-names, fsd-one-component, contract-generated-types. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-server-in-query, state-query-key-factory, state-mutation-place, state-invalidate, state-parallel-requests, state-server-decides. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/frontend.md: 「언어」 · 「옮기지 않은 옛 결정」의 「로딩 · 빈 결과 · 오류마다 화면 상태와 다시 시도 가능 여부」 · 「두 번 처리되면 안 되는 제출」 · 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/contract.ts(고치지 않는다) · apps/playback/web/src/shared/api/ · apps/playback/web/src/widgets/app-shell/model/failure-reason.ts · apps/playback/web/src/widgets/app-shell/ui/session-places/session-places.tsx

## 의도

- 맡는 수용 조건은 없다. 화면의 타입과 검사를 굳은 계약에 맞춰 뒤의 step이 설 바닥을 만든다
- `tdd: false`인 까닭: 타입과 그대로 넘기는 요청 함수다. 뒤의 통합 테스트가 본다

## 작업

- `shared/api`의 `contract.ts` · `schemas.ts` · `index.ts`에 `FoundProjectsResponse` · `ProjectPick` · `ChangeAddedRequest` · `ChangeAddedResponse`와 스키마를 지금의 꼴대로 더하고, 바뀐 `StatusResponse` · `ChangeEvent` · `SessionPlacesResponse` · `ApiErrorKey`에 맞춘다
- `shared/api/request.ts`에 `sendJson(path, body, schema)`를 더한다. `POST`와 `application/json`이고 실패를 `requestJson`과 같은 `RequestError`로 낸다. 받는 쪽 코드는 둘이 같이 쓴다
- `failure-reason.ts`에 두 글을 더한다. `projects-unreadable`: 「추가한 프로젝트의 목록 파일을 읽지 못했다.」 · `projects-unsaved`: 「목록 파일에 쓰지 못했다.」
- `session-places.tsx`의 모르는 세션 줄은 「세션 N」만 보인다
- 검증 세션이 넘기기 전에 커밋하는 것: `app/test/open-app.tsx`의 상태 견본, `entities/day/api/day.msw.ts`의 `samplePlaces`, `app.test.tsx`의 「지워진 폴더에서 시작한 세션이 있는 기록」
- 멈춤: `.claude/rules/frontend.md`: 남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다
- 예상 냄새: `duplicated_code`: `requestJson`의 답 검사를 베끼지 않는다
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
