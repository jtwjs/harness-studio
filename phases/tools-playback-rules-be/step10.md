# Step 10: core-routes-and-origin

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-19
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-10 · 「계층 배치」의 `packages/core` 줄 · 「코드 지도」의 `packages/core/src/start-server.ts` 줄 · 「공통 관심사」
- packages/core/src/start-server.ts · packages/core/src/index.ts
- packages/core/src/start-server.test.ts(지금 동작을 단언하는 테스트. 검증 세션이 테스트 커밋에서 같이 고친다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-19 가운데 「서버 자신의 주소가 아닌 출처나 호스트 이름이 적힌 요청을 거절한다」까지. 넘길 줄을 쓰지 않는 것은 넘기기가 생기는 PR이 맡는다. 다른 사이트의 화면이 이 서버를 불러 기록의 원문을 읽어 가지 못하게 한다

## 작업

- `packages/core/src/start-server.ts`를 고친다
  - `startServer(options: { port: number; handle?: (request: Request) => Response | null | Promise<Response | null> })`
  - `handle`이 `Response`를 내면 그것을 돌려준다. `null`을 내거나 `handle`이 없으면 지금처럼 `/health`와 404로 간다
  - `/health`와 `127.0.0.1`에만 붙는 것은 지금 그대로다
- 출처와 호스트 이름을 보는 법. `handle`을 부르기 전에 본다. `/health`에도 건다
  - 호스트 이름(`Host` 머리)은 `127.0.0.1:<port>`나 `localhost:<port>`여야 한다. 아니면 403이다
  - 출처(`Origin` 머리)는 없거나, `http://127.0.0.1:<port>`나 `http://localhost:<port>`여야 한다. 아니면 403이다. 포트만 달라도 거절한다
  - `<port>`는 서버가 실제로 붙은 포트다. `port`에 0을 넘기면 운영체제가 고른 포트로 견준다
  - 거절의 몸은 `{"error":"forbidden-origin"}`이고 `Content-Type`은 JSON이다. 다른 출처에 응답을 읽게 하는 머리(`Access-Control-Allow-Origin`)를 어느 응답에도 붙이지 않는다
- core는 앱을 import 하지 않는다. `apps/playback/server/src/contract.ts`의 타입도 가져오지 않는다. 거절의 몸은 이 파일에 글자로 둔다
- `handle`이 던진 예외는 500으로 바꾸고 `{"error":"unreadable"}`을 낸다. 서버 로그에는 예외의 이름만 `console.error`로 쓴다. 메시지와 스택에는 경로와 기록의 글이 들 수 있다
- 예상 냄새: `flag_driven_generality`: 검사를 끄는 옵션을 두지 않는다. 허용할 출처의 목록을 인자로 받지 않는다
- 예상 냄새: `inconsistent_failures`: 거절과 오류의 몸은 같은 꼴(`{ error: <열쇠> }`)이다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- 경계 테스트:
  - `출처 머리가 없는 요청은 받는다`
  - `호스트 이름이 서버 자신의 주소가 아닌 경우 > 403으로 거절한다`
  - `출처가 서버 자신의 주소가 아닌 경우 > 403으로 거절한다`
  - `출처의 포트만 다른 경우 > 403으로 거절한다`
  - `거절한 요청은 앱이 넘긴 경로까지 가지 않는다`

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
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 코드 · 주석 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 의존 방향은 앱 → core 한쪽이다. core는 앱을 import 하지 않는다(CLAUDE.md 「구조」).
