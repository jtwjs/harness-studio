# Step 16: scene-texts

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「결정」의 「펼친 장면의 글」 · 「셸 명령이 아닌 행동」 · 「수용 조건」의 AC-136, AC-137, AC-138, AC-139, AC-146
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-8 · 「상세 설계」의 `/api/scenes/` 줄과 「펼친 장면의 다음 행동은」으로 시작하는 줄 · 「개인정보」로 시작하는 줄
- apps/playback/server/src/model/scenes.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/routes.ts
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 step이 고친다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log

## 의도

- 채우는 수용 조건: AC-136 · AC-137 · AC-138 · AC-139 · AC-146. 무엇이 막혔고 에이전트가 무엇을 보고 다음에 무엇을 했는지를 한자리에서 읽는다
- 앞 step 「playback-routes」의 원문 응답 `{ call, text }`를 이 step이 바꾼다. 쓰는 화면이 아직 없어 옛 꼴을 남기지 않는다

## 작업

- `apps/playback/server/src/contract.ts`의 `SceneSourceResponse`를 바꾼다
  - `Piece = { text: string; length: number; cut: boolean }`. `text`는 앞 8,000자, `length`는 전체 글자 수다. 글자는 유니코드 코드 포인트로 센다. 그림 글자가 반으로 잘리지 않는다. 8,000자의 근거: 실제 기록의 막힌 장면에서 센 글 1,197조각 가운데 29조각만 잘린다(2026-12-30에 셈). 4,000자면 86조각이 잘린다
  - `ActionSource`는 `tool`과 `kind`를 갖는다
    - `command`: `command: Piece`
    - `write`: `path: string`, `content: Piece`
    - `edit`: `path: string`, `before: Piece`, `after: Piece`
    - `path`: `path: string`, `range: { offset: number | null; limit: number | null; pages: string | null } | null`. 시작 줄 · 줄 수 · 쪽이다. 셋 다 없으면 `null`이다
    - `input`: `path: string | null`, `input: Piece`. 도구에 준 값의 JSON이다
  - `SceneSourceResponse = { call: string; blocked: ActionSource; said: Piece | { none: "no-record" }; next: ActionSource | { none: "none" | "user-interrupted" | "running" }; results: { ruleValue: string; next: NextKey; nextPattern: string | null }[] }`
  - `results`는 이 호출을 막은 거절마다 하나다. 한 호출을 규칙 둘이 막으면 「직후 결과」가 규칙마다 다를 수 있다. 화면은 장면의 `ruleValue`로 고른다
- 행동의 꼴은 도구 이름이 아니라 준 값으로 가른다: `command`가 글자면 `command` · `file_path`와 `content`가 글자면 `write` · `file_path`와 `old_string`과 `new_string`이 글자면 `edit` · 키가 `file_path` · `offset` · `limit` · `pages`뿐이면 `path` · 그 밖은 `input`이다. `input`의 `path`는 `file_path`가 글자일 때만 있다
- 보인 글은 막힌 호출의 결과 줄에 든 글이다. 글자면 그대로, 조각의 목록이면 글 조각을 줄바꿈으로 잇는다. 결과 줄이 없으면 `{ none: "no-record" }`다
- 다음 행동과 「직후 결과」는 `apps/playback/server/src/model/scenes.ts`의 지금 코드(`findBlocked` · `findNext` · `nextOf`)로 고른다. 고르는 코드를 새로 쓰지 않는다. 막힌 호출이 든 파일 하나를 부를 때 다시 읽어 고른다. 파일의 메모리를 거치지 않는다: `readAll`은 넘기지 않은 파일의 값을 버린다
- 글을 읽는 일은 `apps/playback/server/src/sources/session-log.ts`에 둔다. 부른 번호 둘(막힌 것 · 다음 것)의 준 값과 막힌 것의 결과만 꺼낸다. 지금의 `readCallSource`는 남기지 않는다. 그 단위 테스트는 검증 세션이 걷어 내고 경로의 테스트가 대신 본다
- 이 경로의 답을 만드는 코드는 `apps/playback/server/src/scene-source.ts`를 만들어 옮긴다. `routes.ts`는 이미 크다
- 글이 든 응답에만 `Cache-Control: no-store`를 붙인다
- 거절 기록에 없는 번호는 지금처럼 `not-found`, 막힌 호출을 세션 기록에서 찾지 못하면 지금처럼 `unreadable`이다
- 꺼낸 글을 변수 밖에 담지 않고 `console`에 쓰지 않는다. 실패하면 예외의 메시지도 쓰지 않는다. 글이 들 수 있다
- 예상 냄새: `repeated_switches`: 행동의 꼴을 가르는 곳은 하나다
- 예상 냄새: `primitive_obsession`: 자르기는 `Piece`를 내는 함수 하나가 한다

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
