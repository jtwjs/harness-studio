# Step 3: sort-in-memory

## 읽어야 할 파일

- CLAUDE.md
- apps/playback/server/src/sources/session-index-store.ts: `setUp`과 `callCounts` 질의
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다

## 의도

- step 2에서 30일을 화면으로 처음 연 때가 3.13초, 그다음이 1.59 ~ 2.49초였다. 목표는 2초다
- 답을 만드는 시간의 거의 전부가 행동을 세는 질의(`callCounts`) 하나다. 그 질의가 묶고 세느라 쓰는 임시 표를 SQLite가 파일에 둔다
- 임시 표를 메모리에 두면 가운데 값이 517ms에서 368ms다(색인 사본에서 번갈아 열두 번). 브랜치까지 든 찾아보기를 더하면 481ms다. 찾아보기는 색인을 처음부터 다시 만들게 해서 쓰지 않는다
- `tdd: false`인 까닭: 답은 그대로이고 시간만 준다

## 작업

- `setUp`에서 `PRAGMA temp_store = MEMORY`를 더한다. 이 설정은 연결마다의 것이고 파일에 남지 않는다. `SCHEMA`는 바꾸지 않는다
- 질의와 다른 설정은 고치지 않는다
- 멈춤: 이 한 줄로 안 되는 것이 보이면 고치지 않고 검증 세션에 알린다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` 통과
- 서버의 테스트가 그대로 통과한다
- step 2의 시간을 다시 잰다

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
