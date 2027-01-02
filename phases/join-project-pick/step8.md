# Step 8: read-appended-only

step 7의 앞에 한다. step 7이 실제 화면에서 1초를 넘어 더했다(지휘가 정함, 2027-01-02).

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/system-docs.md. 문서를 고치기 전에 읽는다
- 본보기: apps/playback/server/src/sources/session-index.ts(`fingerprintAt` · `findStart` · `readPart`)
- apps/playback/server/src/sources/log-lines.ts · hook-log.ts · rule-log.ts · logs.ts · session-places.ts · routes.ts(`createPlayback`)
- 테스트: sources/log-lines.test.ts · sources/hook-log.test.ts · sources/rule-log.test.ts · logs.test.ts · session-places.test.ts · project-picks.test.ts

## 의도

- 맡는 수용 조건은 없다. 「추가」를 누르고 줄과 메뉴가 1초 안에 바뀌게 한다
- 지금은 요청마다 훅 기록 약 47만 줄을 처음부터 풀고, 모든 세션의 시작 폴더를 다시 찾는다. 푸는 일이 동기라 요청이 겹치면 시간이 더해진다
- 혼자 온 저장(ms, 가운데 값, 부하 7 ~ 8): 모두 795, 줄 풀기 338, 프로젝트 찾기 322. 넷이 겹치면 4.5 ~ 6.7초(부하 6 ~ 35)
- 답의 값은 지금과 같다

## 작업

- `createLogReader(dir, extension, parse)`: 부를 때마다 폴더를 보고 `{ parsed, unreadableFiles }`를 내는 함수를 돌려준다. `parse`는 `LogLine` 하나를 받아 배열을 낸다. 파일마다 푼 값과 마지막 줄바꿈의 자리를 들고, 커졌으면 그 뒤만 푼다. 짧아졌거나, 크기가 같은데 고친 때가 다르거나, 자리 바로 앞의 지문이 다르면 처음부터 푼다. 지워진 파일의 것은 버린다
- 줄바꿈이 없는 마지막 줄은 들고 있지 않는다. 읽을 때마다 다시 풀어 지금처럼 낸다
- 이미 낸 배열은 바꾸지 않는다. 다른 요청이 쓰고 있다
- `createHookLogReader(dir)` · `createRuleLogReader(dir)`: 부를 때마다 `HookLog` · `RuleLog`를 내는 함수를 돌려준다. `readHookLog` · `readRuleLog` · `readLogLines`는 남기지 않는다
- 처음과 마지막 시각 때문에 모든 줄을 정렬하는 것을 한 번 훑는 것으로 바꾼다. 같은 시각이 여럿이면 처음은 앞의 것, 마지막은 뒤의 것이다
- 겹친 요청(`logs.ts`): 도는 읽기에는 합류하지 않고, 그다음 읽기 하나를 같이 기다린다. 도는 읽기는 요청 앞에 쓰인 줄을 놓쳤을 수 있다. 실패한 읽기가 다음 읽기를 막지 않게 한다. 여기서 같이 쓰는 것은 훅 기록 · 규칙 기록 · 세션 파일의 목록이다
- 추가한 목록 파일은 같이 쓰지 않는다. 요청마다, 기록을 다 읽은 뒤에 읽는다. 앞에서 읽으면 기다리는 동안 바뀐 목록을 놓친다. 목록과 세션 폴더를 둘 다 못 읽으면 지금처럼 `projects-unreadable`이 먼저다
- 세션의 시작 폴더: 찾은 것을 세션 파일마다 들고 있는다. 첫 줄 가운데 처음 나온 값이라 덧붙어도 안 바뀐다. 못 찾은 것은 들고 있지 않는다. 파일이 짧아졌으면 다시 찾는다. 목록에서 사라진 파일의 것은 버린다
- 본 클론과 폴더가 남았는지는 들고 있지 않고 지금처럼 매번 본다. 폴더를 지우거나 옮기면 답이 바뀌고, 들고 있으면 서버를 다시 켰을 때와 프로젝트가 달라진다. 이 몫은 약 30ms다
- 들고 있는 것은 모두 `createPlayback` 하나에 속한다. 모듈의 전역에 두지 않는다
- `docs/system/devices.md` 「목록의 답을 서버 메모리에 두지 않는다」: 답은 두지 않고 푼 줄은 둔다는 것과 까닭을 적는다. `docs/system/timeline.md`에 이어 읽기 · 겹친 요청 · 시작 폴더를 적는다. 까닭의 자유 글이 푼 줄에 드는지 보고, 들면 devices.md의 「까닭을 서버 메모리에 두지 않는다」와 어긋나니 멈추고 알린다
- 하지 않는 것: 저장만을 위한 짧은 길 · 거른 결과를 들고 있기 · 화면이 다시 부르는 것 줄이기 · 색인의 멈춤
- 멈춤: 위에 없는 장치가 더 필요하면 멈추고 알린다
- 예상 냄새: `duplicated_code`: 지문을 재는 코드를 한 벌 더 쓰지 않는다. `mutable_data`: 들고 있는 값을 바꾸는 곳은 파일마다 한 곳이다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과(`verify.typecheck`)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 실제 기록으로 앞뒤를 번갈아 잰다. 규칙 기록의 폴더도 넣는다. 혼자 온 저장이 0.4초를 넘거나, 넷을 겹쳤을 때 기록 읽기가 0.5초를 넘으면 고침을 더하지 않고 지휘에 알린다
- 서버 메모리의 앞뒤를 `summary`에 적는다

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
