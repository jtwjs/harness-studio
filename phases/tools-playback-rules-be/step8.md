# Step 8: list-order-and-daily

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「작은 추세 그림의 날이 거절 기록의 첫 줄보다 앞이다」 · 「수용 조건」의 AC-50
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/server/src/model/rows.ts` · `apps/playback/server/src/model/hook-rows.ts` · `apps/playback/server/src/model/rule-rows.ts` 줄 · 「화면이 부르는 경로」의 `GET /api/rules` 줄 · 「세는 법」의 「목록의 처음 차례는」 줄
- apps/playback/server/src/model/rules.ts · apps/playback/server/src/model/status-words.ts(앞 step이 만든 것) · apps/playback/server/fixtures/session-facts.ts(시험이 쓰는 도움 함수. `model/rows.ts`의 타입을 가져온다)
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-3, R-4, R-5, R-12, R-14 · 「세는 법」
- apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/sources/hook-log.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/rule-files.ts(이 step이 받는 값의 타입)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-50(목록의 처음 차례와 날마다의 막은 수). 차례는 서버가 주고 화면은 다시 세지 않는다(R-3)

## 작업

- 먼저 `apps/playback/server/src/model/rules.ts`를 셋으로 나누고 `rules.ts`를 지운다. 훅 줄과 글 규칙 줄은 바뀌는 까닭이 다르다. 동작은 바꾸지 않는다. 테스트 파일은 검증 세션이 이미 나눴다. 나누기와 아래의 더하기는 커밋을 가른다
  - `model/hook-rows.ts`: `buildHookRows` · `createHookOf`와 그것들만 쓰는 것
  - `model/rule-rows.ts`: `buildRuleRows` · `RuleCounts`와 그것들만 쓰는 것
  - `model/rows.ts`: `SessionFacts`와 두 파일이 같이 쓰는 것(시험 가르기 · 가리지 못한 줄 세기 · 상태와 까닭 만들기 · `repoOf`의 타입). `hook-rows.ts`와 `rule-rows.ts`는 서로 import 하지 않는다
- `apps/playback/server/src/model/rows.ts`에 `orderRows`를, `apps/playback/server/src/model/hook-rows.ts`에 `dailyBlocked`와 `blockedByRepo`를 더한다
  - `orderRows(rows: RuleRow[]): RuleRow[]`: 상태의 차례(`status-words.ts`의 배열)로 놓고, 같은 상태 안에서는 막은 횟수가 큰 것부터 놓는다. 막은 횟수가 센 값이 아닌 줄은 같은 상태 안에서 뒤다. 그래도 같으면 `id`의 글자 차례다. `hook-unknown` 줄은 늘 맨 아래다. 받은 배열을 바꾸지 않고 새 배열을 낸다
  - `dailyBlocked(input: { blockedAt: number[]; firstDenyMs: number | null; now: Date }): DayCount[]`: 그 줄의 막힘(한 메시지에서 같이 막힌 것은 한 번)의 시각을 받아 날마다의 수를 낸다
  - `blockedByRepo(input: { denies: Deny[]; sessions: SessionFacts; repoOf: (line: { repo: string; session: string | null }) => string }): RepoCounts[]`: 훅 한 줄의 거절 줄들을 받아 레포마다의 막은 횟수를 낸다. 세는 법은 그 줄의 막은 횟수와 같다(한 메시지에서 같이 막힌 것은 한 번, 시험은 뺀다). `judgments`는 `null`이다. 차례는 레포 이름의 글자 차례다
- `dailyBlocked`의 날
  - 날은 서버가 도는 컴퓨터의 시각으로 가른다. `day`는 `YYYY-MM-DD`다
  - 끝은 `now`의 날이다. 처음은 `now`의 날에서 29일 앞과, 거절 기록 전체의 첫 줄의 날 가운데 나중의 날이다(그 줄의 첫 막힘이 아니라 기록 전체의 첫 줄이다)
  - 그 사이의 날은 빠짐없이 한 칸씩 넣는다. 막음이 없는 날은 `blocked: 0`이다
  - 거절 기록이 하나도 없으면 빈 배열이다
- `buildHookRows`가 `now: Date`를 더 받고 훅 줄의 `daily`를 이 함수로 채운다. `firstDenyMs`는 받은 거절 줄 전체(시험과 다른 줄의 것도 든다)의 가장 이른 `atMs`다. 한 메시지에서 같이 막힌 것의 시각은 그 가운데 가장 이른 것이다. 시험으로 가른 막힘은 넣지 않는다. 글 규칙 줄과 `hook-unknown` 줄의 `daily`는 빈 배열 그대로다
- 30일의 값은 `status-words.ts`에 둔다
- 예상 냄새: `side_effects_in_calculation`: `model`의 함수는 파일을 읽지 않고 로그를 쓰지 않는다. 읽은 값을 인자로 받아 값을 돌려준다
- 예상 냄새: `referential_opacity`: 지금 시각은 인자로 받는다
- 예상 냄새: `mutable_data`: `orderRows`는 받은 배열을 그 자리에서 정렬하지 않는다
- 예상 냄새: `loops`: 날의 목록은 처음 날과 끝 날에서 만들고, 수는 날의 열쇠로 묶어 센다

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
