# Step 6: watch-project-list

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「다른 탭에서 추가하거나 뺐다」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「색인 맞추기 (둘째 PR)」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/record-watch.ts(`lookAtRecords` · `findTouched` · `createRecordWatch`) · apps/playback/server/src/day-routes.ts의 `createProjectFinder` · apps/playback/server/src/routes.ts의 `answerEvents`
- 옛 테스트: `sources/record-watch.test.ts` · `day-routes.test.ts`의 「바뀐 알림 경로」

## 의도

- 맡은 수용 조건은 없고, 상황별 동작의 「다른 탭에서 추가하거나 뺐다」를 채운다. 탭 둘의 메뉴가 서로 다르면 어느 쪽이 맞는지 모른다

## 작업

- `lookAtRecords`가 목록 파일도 본다. 자리는 `projectListFileOf`에서 받는다
- 알림의 꼴을 `ChangeEvent`로 맞춘다. 목록 파일이 바뀌었으면 `listChanged`가 `true`이고 `projects`는 바뀐 뒤에 추가되어 있는 것 모두다. 빈 배열이어도 `listChanged`가 `true`면 알린다. 둘 다 비었으면 지금처럼 알리지 않는다
- `createRecordWatch`의 `projectsOf`는 `eventOf: (changes) => Promise<ChangeEvent>`가 되고, 듣는 함수와 `announce`는 `ChangeEvent`를 받는다. 목록 파일을 못 읽으면 `projects`는 빈 배열이다
- 목록 파일이 바뀌면 `createProjectFinder`가 담아 둔 자리를 버리고 다시 읽는다. 안 그러면 새로 추가한 프로젝트의 바뀜을 알리지 못한다
- 추가하지 않은 프로젝트의 세션만 바뀌었으면 알리지 않는다. 모르는 세션으로 보고 모두에게 알리지 않는다
- 깨진 목록 파일도 바뀐 것이다. 화면이 다시 불러 까닭을 보게 `listChanged`를 알린다
- 멈춤: 없음
- 예상 냄새: `primitive_obsession`: `send`가 배열 하나가 아니라 `ChangeEvent`를 받게 한다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 phase가 계약에 맞춘다)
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
