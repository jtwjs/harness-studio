# Step 2: keep-pr-number

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-9
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/session-log.test.ts · apps/playback/server/src/sources/session-index-store.test.ts · apps/playback/server/src/sources/session-index.test.ts

## 의도

- AC-15 · AC-32가 기대는 값이다. 작업이 만든 PR의 번호를 색인에서 읽는다

## 작업

고칠 파일: `apps/playback/server/src/sources/session-log.ts` · `apps/playback/server/src/sources/session-index-store.ts` · `apps/playback/server/src/sources/session-index.ts`

- `SessionEvent`의 `result`에 `madePr: number | null`을 더한다. `toolUseResult.gitOperation.pr`의 `action`이 `created`이고 `number`가 1 이상의 정수일 때만 값이 있다. 결과 글은 뒤지지 않는다
- `READER_VERSION`을 하나 올린다. `events` 표에 `made_pr INTEGER` 칸을 더한다. 표의 판은 표의 글에서 저절로 바뀐다
- 색인의 물음 하나를 더한다. 겹친 줄은 한 번만 낸다

```ts
madePrsOf: (files: string[]) => { call: string; branch: string | null; pr: number }[];
```

- `branch`는 그 번호를 부른 행동(`kind = 'call'`)의 것이다
- 가린 샘플: `{"type":"user","toolUseResult":{"gitOperation":{"pr":{"number":12,"url":"https://example.com/pull/12","action":"created"}}},"message":{"content":[{"type":"tool_result","tool_use_id":"call-1"}]}}`
- 색인에 파일 경로 · 명령 · 주소를 담지 않는다. 번호만 담는다
- 이 칸은 「분석」도 쓴다. 앱이나 작업의 이름은 여기 담지 않는다
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 커밋의 번호나 PR의 주소를 미리 담지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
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
