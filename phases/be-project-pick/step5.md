# Step 5: answer-picks

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-5, AC-6, AC-7, AC-8, AC-21
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「API (둘째 PR)」 · 「요청 하나 따라가기」 · 「공통 관심사」의 보안, 개인정보
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/routes.ts · apps/playback/server/src/found-projects.ts · apps/playback/server/src/sources/project-list.ts · apps/playback/server/src/day-routes.ts의 `stampSessions` · `packages/core/src/start-server.ts`의 `isFromSelf`

## 의도

- 채우는 수용 조건: AC-5 · AC-6 · AC-7 · AC-8 · AC-21의 요청 몫. 화면이 누른 것이 파일까지 가는 길이다

## 작업

- `GET /api/projects/found`: `found.projects`마다 `ProjectPick`을 낸다. 차례는 `nameProjects`의 차례다. `short`는 그 줄의 약자이고, `sessions`는 `sessionFiles`의 수다. 추가했는데 기록이 없어진 것은 `sessions`가 0이고 `lastDay`가 `null`이다. `lastDay`는 세션 파일과 맡긴 에이전트의 파일을 고친 때 가운데 가장 늦은 날이고, 색인을 부르지 않는다. 폴더는 홈으로 시작하면 `~`로 줄인다
- `POST /api/projects/added`: `Content-Type`이 `application/json`이 아니거나, 몸이 JSON이 아니거나, `add`와 `remove`가 글자의 배열이 아니거나, 같은 `key`가 둘 다에 있으면 `bad-request`다. 몸은 `unknown`으로 받아 여기서 검사한다
- `add`에 찾은 것도 추가한 것도 아닌 `key`가 하나라도 있으면 `not-found`이고 아무것도 쓰지 않는다. `remove`의 없는 `key`는 이미 뺀 것으로 본다
- 자료 폴더가 레포나 기록 폴더 안이면(`dataFolderState`가 `inside-repo`나 `inside-records`) 쓰지 않고 `projects-unsaved`로 답한다. 로컬 경로가 든 파일이 커밋될 수 있다. 아직 없는 자료 폴더는 막지 않는다
- 저장한 뒤 입구를 다시 불러 `follow`가 불린 다음에 답한다. 그래야 화면이 이어서 부른 상태가 이미 「읽는 중」이다
- `GET /api/status`의 `projectListFile`은 `projectListFileOf`, `index.projects`는 `reading()`이다
- 서버 로그에는 지금처럼 경로의 꼴과 걸린 시간만 쓴다
- 다른 사이트에서 온 요청은 `packages/core`가 이미 거절한다. 고치지 않는다. 테스트가 실제 서버를 띄워 이 경로에서도 막히는지 본다
- 멈춤: 없음
- 예상 냄새: `large_class`: `routes.ts`에 몸 검사와 답 만들기를 다 넣지 않는다. 새 파일 `apps/playback/server/src/project-picks.ts`에 두고 `routes.ts`는 잇기만 한다
- 예상 냄새: `long_parameter_list`: `Asked`에 몸을 더해 넘긴다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `다른 사이트의 주소에서 와서 목록이 바뀔 수 있는 경우`
  - `모르는 프로젝트가 섞여 반만 저장될 수 있는 경우`
  - `자료 폴더가 레포 안이라 로컬 경로가 커밋될 수 있는 경우`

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
