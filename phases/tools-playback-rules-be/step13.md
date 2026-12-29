# Step 13: keep-read-sessions

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「첫 PR의 서버가 세션 기록을 아직 읽는 중이다」 · 「수용 조건」의 AC-133
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-3, R-8 · 「코드 지도」의 `sources/file-memory.ts` 줄과 `sources/session-log.ts` 줄 · 「도구가 쓰는 것」의 「색인은 둘째 PR에서 들어온다」 줄
- apps/playback/server/src/routes.ts · apps/playback/server/src/main.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/log-lines.ts
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-133. 실제 기록에서 목록 한 번에 6초쯤이 걸리고, 거의 모두가 막힌 세션의 파일을 요청마다 끝까지 읽는 시간이다. 추린 값을 메모리에 들어 두 번째 요청부터 바뀐 파일만 읽는다
- 앞 step 「playback-routes」의 「요청마다 다시 읽는다. 담아 두지 않는다」와 「`reading`은 늘 `false`다」를 이 step이 바꾼다

## 작업

- `apps/playback/server/src/sources/file-memory.ts`를 만든다
  - `createFileMemory<Value>(read: (file: string) => Promise<Value | null>): { readAll(files: string[]): Promise<Map<string, Value | null>>; isReading(): boolean }`
  - 파일마다 크기와 고친 시각을 읽기 전에 보고, 둘 다 앞과 같으면 들고 있던 값을 낸다. 하나라도 다르면 다시 읽는다. 읽는 동안 파일이 자라면 다음 번에 크기가 달라 다시 읽는다
  - 같은 파일을 읽는 중이면 새로 읽지 않고 그 읽기를 함께 기다린다
  - `readAll`에 넘기지 않은 파일의 값은 버린다. 없어진 파일이 메모리에 남지 않는다
  - `read`가 `null`을 냈거나 파일이 없으면 값은 `null`이고 들고 있지 않는다. 다음 번에 다시 읽는다
  - 한꺼번에 읽는 파일의 수에 한도를 둔다. 지금 `routes.ts`의 `FILES_AT_ONCE`와 같은 뜻이다
  - `isReading`은 `readAll`을 부른 바로 그때부터 그 부름이 끝날 때까지 `true`다. 도는 부름이 여럿이면 모두 끝나야 `false`다
- `apps/playback/server/src/sources/session-log.ts`의 `readSession`을 고친다: 파일을 통째로 글자로 올리지 않고 조각으로 나눠 줄마다 읽는다. 내는 값은 지금과 같다(줄바꿈 없이 끝난 마지막 줄을 깨진 줄로 세지 않는 것도 같다). 만든 실험에서 통째로 읽으면 서버가 1.5~2.1GB를 붙들고, 조각으로 읽으면 0.4GB 아래였다. 한글이 조각의 경계에서 잘리지 않게 바이트로 줄을 가른 뒤 글자로 바꾼다
- `apps/playback/server/src/routes.ts`를 고친다
  - `createHandler`를 `createPlayback(deps: { config: Config; home: string; now: () => Date }): { handle: (request: Request) => Promise<Response | null>; readAhead: () => Promise<void> }`로 바꾼다. 파일의 메모리는 `createPlayback` 한 번에 하나다
  - `readAhead`는 막힌 세션의 파일을 메모리에 읽어 둔다. 실패해도 던지지 않고 예외의 이름만 `console.error`로 쓴다. 메시지에는 경로가 들 수 있다
  - 목록 · 상세 경로는 메모리에서 행동을 받는다. 도는 읽기가 있으면 함께 기다린다
  - 상태 경로는 세션의 행동을 기다리지 않는다. 상태의 칸은 규칙 기록 · 훅 기록 · 세션마다의 작업 폴더만으로 낸다. `reading`은 파일의 메모리의 `isReading()`이다
  - 규칙 기록 · 훅 기록 · 작업 폴더 · 규칙 파일은 지금처럼 요청마다 읽는다. 원문 경로도 지금처럼 원본에서 읽고 담아 두지 않는다
- `apps/playback/server/src/main.ts`를 고친다: `handle`을 `startServer`에 넘기고, 서버를 띄운 뒤 `readAhead`를 기다리지 않고 부른다
- 메모리에 드는 것은 `SessionEvents`뿐이다. 명령 원문 · 도구 결과 · 지시 글 · 답 글을 담지 않는다. 디스크에는 아무것도 쓰지 않는다
- 예상 냄새: `side_effects_in_calculation`: 메모리를 다루는 일은 `file-memory.ts` 안에만 둔다. `model`은 받은 값만 센다
- 예상 냄새: `speculative_generality`: 비우는 시간 · 크기 한도 · 디스크에 쓰는 길을 만들지 않는다. 둘째 PR의 색인이 맡는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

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
