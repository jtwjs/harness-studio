# Step 4: session-log-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「막힌 뒤의 성공이 고친 것인지 돌아간 것인지」 · 「한 메시지에서 같이 부른 호출이 같이 막혔다」 · 「막힌 호출과 한 번에 같이 불린 호출이 있다」 · 「세션이 시작한 작업 폴더가 임시 폴더다」 · 「세션 기록이 없어 시험인지 가리지 못한다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-7, R-8, R-14, R-16 · 「코드 지도」의 `apps/playback/server/src/sources/session-log.ts` 줄
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-38 · AC-39 · AC-103 · AC-113 · AC-123의 재료. 이 step은 세션 기록에서 호출 · 결과 · 사람이 친 줄 · 작업 폴더를 차례대로 읽어 내는 데까지다. 다음 행동을 가르는 것은 `model/scenes.ts`의 step이 한다

## 작업

- `apps/playback/server/src/sources/session-log.ts`를 만든다
  - `findSessionFiles(dir: string): Promise<Map<string, string>>`: 세션 번호에서 파일 경로로. `<dir>/<프로젝트 폴더>/<세션>.jsonl`만 본다. 서브에이전트의 폴더(`subagents`)는 첫 PR이 읽지 않는다
  - `readStartFolder(file: string): Promise<string | null>`: `cwd`가 있는 첫 줄의 값만 읽는다. 파일을 끝까지 읽지 않는다
  - `readSession(file: string): Promise<SessionEvents | null>`
  - `readCallSource(file: string, call: string): Promise<string | null>`: 그 부른 번호의 `tool_use`의 `input`을 글로 낸다. `input.command`가 글자면 그 글자, 아니면 `input`의 JSON 글자다. 못 찾으면 `null`이다
  - `type SessionEvents = { events: SessionEvent[]; lastMs: number | null; brokenLines: number }`
  - `type SessionEvent = { kind: "call"; call: string; message: string; tool: string; atMs: number } | { kind: "result"; call: string; failed: boolean; atMs: number } | { kind: "user"; atMs: number }`
- 읽는 법
  - `type`이 `assistant`인 줄의 `message.content`에서 `type`이 `tool_use`인 것마다 `call` 하나를 낸다. `message`는 `message.id`다
  - `type`이 `user`인 줄의 `message.content`에서 `type`이 `tool_result`인 것마다 `result` 하나를 낸다. `failed`는 `is_error`가 `true`일 때다
  - 사람이 친 줄(`user`)은 둘이다. 세션 기록의 `type`이 `user`인 줄에는 사람이 치지 않은 것(백그라운드 일의 알림 · 대화 요약 · 플러그인이 넣은 글 · 다른 세션의 메시지)이 많이 섞여 있다. 그것을 사람이 친 줄로 읽으면 다음 행동이 「사용자가 끼어듦」으로 틀리게 나온다
    - `type`이 `user`이고, `isMeta`와 `isCompactSummary`가 `true`가 아니고, `toolUseResult`가 없고, `tool_result`가 하나도 없는 줄. 그 가운데 `origin`이 있으면 `origin.kind`가 `human`인 줄만 센다. `origin`이 없으면 글이 `<local-command-` · `<bash-stdout` · `<bash-stderr` · `<task-notification`으로 시작하는 줄을 뺀다(명령이 낸 출력과 알림이다). 사람이 끊은 표시(`[Request interrupted`로 시작하는 글)와 사람이 친 명령(`<command-` · `<bash-input`으로 시작하는 글)은 `origin`이 없고, 센다
    - `type`이 `attachment`이고 `attachment.type`이 `queued_command`이고 `attachment.origin.kind`가 `human`인 줄. 에이전트가 일하는 동안 사람이 친 글이다. 시각은 그 줄의 `timestamp`다
  - 그 밖의 줄은 버린다. 모르는 키는 두고 읽는다. JSON으로 읽히지 않는 줄은 `brokenLines`에 세고 건너뛴다. 빈 줄은 세지 않는다. 마지막 줄이 줄바꿈 없이 끝나고 JSON으로 읽히지 않으면 쓰는 중인 줄로 보고 세지 않는다
  - 호출 · 결과 · 사람이 친 줄로 읽을 줄인데 시각이 시각으로 읽히지 않거나, 호출에 `message.id` · `id` · `name`이 없거나, 결과에 `tool_use_id`가 없으면 그 줄을 `brokenLines`에 센다
  - `events`의 차례는 파일의 줄 차례다. 시각으로 다시 놓지 않는다
  - `lastMs`는 그 세션의 마지막 행동의 시각이다: `call`과 `result` 가운데 가장 늦은 `atMs`다. 사람이 친 줄과 버린 줄의 시각은 넣지 않는다(대화 요약이나 알림은 행동 없이도 나중에 붙는다). 행동이 없으면 `null`이다
- 이 파일은 호출의 `input`과 결과의 글, 사람이 친 글을 `SessionEvents`에 담지 않는다. 원문은 `readCallSource`가 그때 읽어 돌려줄 때만 메모리에 있다. 서버 로그에 쓰지 않는다
- 파일이 없거나 못 읽으면 `readSession`은 예외를 던지지 않고 `null`을 낸다(반환 타입을 `Promise<SessionEvents | null>`로 쓴다). 「읽지 못함」과 「행동이 없음」을 밖에서 가를 수 있어야 한다
- 가린 샘플
  - 파일: `<세션 기록 폴더>/<프로젝트 폴더>/<세션>.jsonl`. 한 줄이 JSON 하나다. 서브에이전트의 기록은 `<세션>/subagents/` 아래의 `*.jsonl`이다
  - 에이전트의 줄: `{"type":"assistant","sessionId":"sess-0001","cwd":"/work/sample-repo","gitBranch":"feature/sample","timestamp":"2026-12-01T01:00:00.000Z","message":{"id":"msg_sample_01","content":[{"type":"tool_use","id":"toolu_sample_0001","name":"Bash","input":{"command":"<가린 명령>"}}]}}`
    - 한 메시지(`message.id`가 같다)가 여러 줄로 나뉘어 적힐 수 있다. 한 메시지에서 같이 부른 호출은 `message.id`가 같은 `tool_use`들이다
  - 결과의 줄: `{"type":"user","sessionId":"sess-0001","cwd":"/work/sample-repo","timestamp":"2026-12-01T01:00:01.000Z","toolUseResult":{},"message":{"content":[{"type":"tool_result","tool_use_id":"toolu_sample_0001","is_error":true}]}}`
  - 사람이 친 줄: `{"type":"user","sessionId":"sess-0001","cwd":"/work/sample-repo","timestamp":"2026-12-01T01:00:05.000Z","message":{"content":[{"type":"text","text":"<가린 글>"}]}}`. `isMeta`가 `true`인 줄과 `toolUseResult`가 있는 줄은 사람이 친 줄이 아니다. `message.content`가 문자열인 줄도 있다
  - `timestamp`는 UTC다. 세션이 시작한 작업 폴더는 그 파일에서 `cwd`가 있는 첫 줄의 값이다
- 예상 냄새: `leaky_boundary`: 세션 기록의 JSON 꼴을 밖으로 내지 않는다. `SessionEvent`로 바꿔 낸다
- 예상 냄새: `inconsistent_failures`: 못 읽은 파일은 `null`, 못 읽은 줄은 수로 알린다. 둘을 섞지 않는다
- 예상 냄새: `long_function`: 줄 하나를 `SessionEvent`들로 바꾸는 함수와 파일을 줄로 읽는 함수를 가른다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 코드 · 주석 · 시험 자료 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 실제 기록(규칙 기록 · 훅 기록 · 세션 기록)을 레포에 넣지 않는다. 시험 자료에는 만든 값만 쓴다(R-13).
- 서버 로그(`console.*`)에 명령 원문 · 도구 결과 · 지시 글 · 답 글 · 자유 글(`note`)을 쓰지 않는다. 종류 이름과 수만 쓴다(R-8 · R-15).
- 도구의 자료 폴더 밖에는 어떤 파일도 쓰지 않는다. 기록 폴더와 레포는 읽기만 하고, 깃을 읽을 때 잠금을 잡지 않는다(R-1 · R-9).
- (선택) 이 step만의 멈춤 조건: `apps/playback/server/src/contract.ts`의 꼴을 바꿔야 하면 고치지 않고 멈춘다. 화면 phase가 같은 파일을 보고 나란히 돈다. 검증 세션에 바꿀 칸과 까닭을 알린다
