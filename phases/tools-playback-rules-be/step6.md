# Step 6: hook-rows

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「막은 횟수가 거절 기록과 훅 기록에서 다르다」 · 「거절 줄에 세션 칸이 없다」 · 「한 메시지에서 같이 부른 호출이 같이 막혔다」 · 「세션이 시작한 작업 폴더가 임시 폴더다」 · 「세션 기록이 없어 시험인지 가리지 못한다」 · 「훅 기록의 세션 칸이 시험 표시다」 · 「규칙을 검사하지 않는 훅의 줄이 훅 기록에 있다」 · 「수용 조건」의 AC-30, AC-35, AC-39, AC-94, AC-126, AC-128, AC-129
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/server/src/model/rules.ts` · `apps/playback/server/src/model/status-words.ts` 줄 · 「화면이 부르는 경로」의 `GET /api/rules` 줄 · 「ADR 문턱을 넘지 않은 기술 결정」의 「거절 줄을 목록의 훅 줄에 잇는 법」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-3, R-4, R-5, R-12, R-14 · 「세는 법」
- apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/sources/hook-log.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/rule-files.ts(이 step이 받는 값의 타입)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-30(돈 횟수 · 막은 횟수 · 건너뛴 수) · AC-35(건너뛴 줄만 있는 훅의 갈래) · AC-39 가운데 거절 줄(시험을 따로 센다) · AC-94(거절 줄을 훅 한 줄에 잇는다) · AC-126(목록에 넣지 않는 훅은 줄이 없다) · AC-128(표에 없는 `rule-log-` 이름) · AC-129(목록에 넣지 않는 이름인데 막은 훅은 줄이 있다). 훅 한 줄의 수가 틀리면 어느 훅을 볼지의 판단이 틀린다

## 작업

- `apps/playback/server/src/model/status-words.ts`를 만든다. 상태 열쇠의 차례(`contract.ts`의 `StatusKey` 아홉을 ARCHITECTURE 「세는 법」 첫 줄의 차례로 둔 배열)와 기준 숫자를 이 파일 한 곳에 둔다. 기준 숫자의 값은 ARCHITECTURE 「세는 법」이 정본이다. 값을 다른 파일에 다시 적지 않는다. 이 파일은 선언만 있어 짝 테스트 검사에서 빠져 있다
- `apps/playback/server/src/model/rules.ts`를 만든다
  - `buildHookRows(input: { denies: Deny[]; hookLines: HookLine[]; sessions: SessionFacts; hasRuleLog: boolean }): { rows: RuleRow[]; undividedLines: number; offListHooks: StatusResponse["offListHooks"] }`. `hasRuleLog`는 규칙 기록에서 읽은 줄이 하나라도 있는지다. 부르는 쪽이 넘긴다
  - `createHookOf(input: { denies: Deny[]; hookLines: HookLine[] }): (deny: Deny) => string | null`: 거절 줄이 드는 줄의 훅 이름을 내는 함수를 만든다. 「훅 모름」이면 빈 글자, 첫 PR이 세지 않는 줄(`origin`이 `project`)이면 `null`이다. 뒤의 장면 step이 같은 함수를 쓴다
  - `type SessionFacts = Map<string, { test: boolean; messageOf: Map<string, string> }>`: 세션 번호마다 시험인지와, 부른 번호에서 메시지 번호로 가는 표다. 세션 기록을 못 읽은 세션은 이 표에 없다. 이 타입은 이 파일이 내보내고 `routes.ts`가 채운다
- 훅 줄을 만드는 법
  - 훅 이름으로 보는 것은 셋이다: 훅 기록의 훅 칸 · 거절 줄의 `hook` 키의 값 · 거절 줄의 규칙 값이 `훅/상세` 꼴일 때 `/` 앞의 글자
  - 거절 줄은 `hook` 키가 있으면 그 값의 줄에 잇는다. 없으면 규칙 값이 위 셋 가운데 하나와 같거나 `/` 앞의 글자가 있으면 그 줄에 잇는다. 그래도 못 이으면 `kind`가 `hook-unknown`인 줄 하나에 모은다
  - `origin`이 `project`인 거절 줄은 훅 줄을 만들거나 잇는 데 쓰지 않는다. 첫 PR은 그 줄을 어느 줄에도 세지 않는다
  - `hook-unknown` 줄은 거절 줄이 하나라도 그리로 갈 때만 만든다. `blocked`와 `test`만 센 값이다. `againInSession` · `sessions` · `ran` · `skipped` · `unseen` · `blockedRate`는 `{ none: "no-record" }`, `status`와 `reason`은 `null`, `noSession`은 0이다
- 목록에 넣지 않는 훅(사용자가 정함: 규칙을 검사하지 않고 기록만 남기는 훅은 규칙 목록과 돈 횟수에서 빼고, 뺀 훅의 수를 보인다. 지휘가 같은 기준으로 넓힘: 호출이나 턴을 보고 막거나 알리는 훅만 목록에 둔다)
  - 이름 표를 `rules.ts`의 상수 하나로 둔다. 이름은 열둘이다: `rule-log-judge` · `rule-log-loaded` · `rule-log-after-compact` · `rule-log-signal` · `rule-log-observe` · `rule-log-sweep` · `review-status` · `conductor-context` · `identifier-session` · `cadence-reminder` · `auto-format` · `prod-db-check`
  - 표에 없어도 이름이 `rule-log-`로 시작하면 목록에 넣지 않는다
  - 훅 기록의 줄 가운데 이 이름들의 줄로는 훅 줄을 만들지 않고, 어느 줄의 어느 수에도 넣지 않는다. 이름마다 줄 수를 세어 `offListHooks`에 싣는다(`name` · `lines` · `inTable`). 시험 줄(`test: true`)은 세지 않는다. `inTable`은 이름이 표에 있으면 `true`, `rule-log-`로 시작하기만 하면 `false`다. 차례는 이름의 글자 차례다
  - 다만 그 이름의 훅에 이어지는 거절 줄이 하나라도 있으면 빼지 않는다. 여느 훅처럼 줄을 만들고 `offListHooks`에는 싣지 않는다. 막은 훅을 말없이 숨기지 않으려는 것이다(표가 틀린 때다)
  - 표의 이름은 하네스 플러그인 1.14.0의 훅에서 모았다. 이 사실을 표 옆 주석 한 줄에 적는다
- 수를 세는 법
  - 막은 횟수: 그 줄에 이은 거절 줄을 센다. 한 세션의 한 메시지에서 같이 막힌 호출들은 한 번이다. 메시지 번호를 모르는 거절 줄(세션 기록이 없다 · 부른 번호가 없다)은 줄마다 한 번이다
  - 같은 세션에서 다시 막힌 횟수: 세션마다 그 줄의 막힘을 세어, 둘째 막힘부터의 수를 모두 더한다. 막힌 세션 수: 그 줄이 한 번이라도 막은 세션의 수다
  - 세션 칸이 없는 거절 줄은 막은 횟수에는 넣고 위 둘에는 넣지 않는다. `noSession`에 센다
  - `hasRuleLog`가 `false`이면 막은 횟수 · 다시 막힌 횟수 · 막힌 세션 수는 `{ none: "no-record" }`다. 규칙 기록 폴더를 안 채운 때에 모든 훅이 「한 번도 안 걸림」으로 보이는 것을 막는다(R-4)
  - 돈 횟수 · 건너뛴 수 · 못 본 줄: 훅 기록에서 `sawTarget`인 줄 · `skipped`인 줄 · `unseen`인 줄을 센다. 훅 기록에 그 훅의 줄이 하나도 없으면 셋 다 `{ none: "no-record" }`다
  - 막은 비율: 분자는 훅 기록에서 `blocked`인 줄의 수, 분모는 돈 횟수다. 훅 기록에 그 훅의 줄이 없거나 돈 횟수가 0이면 `{ none: "no-record" }`다. 거절 기록의 막은 횟수를 분자로 쓰지 않는다. 두 기록의 기간이 다르면 비율이 틀린다
- 시험을 가르는 법
  - 훅 기록의 `test: true`인 줄은 모든 수에서 뺀다
  - 거절 줄은 그 세션이 `SessionFacts`에서 `test: true`이면 기본 수에서 빼고 `row.test.blocked`에 센다
  - 세션이 `SessionFacts`에 없는 거절 줄은 기본 수에 넣고 `undividedLines`에 센다
- 상태를 정하는 법: ARCHITECTURE 「세는 법」 첫 줄의 갈래를 위에서부터 대 본다. 첫 PR은 관측 줄을 읽지 않아 도움 · 방해 판정이 늘 0이다. 그래서 `harm-heavy`와 `measuring-after-fix`는 내지 않는다. `reason.n`에는 그 갈래를 정한 수를 싣는다

  | 갈래(`status`)          | 훅이 드는 때                                   | `reason.key`           | `reason.n`          |
  | ----------------------- | ---------------------------------------------- | ---------------------- | ------------------- |
  | `again-in-session`      | 같은 세션 안에서 다시 막힌 세션이 기준 수 이상 | 같은 글자              | 다시 막힌 세션의 수 |
  | `again-across-sessions` | 막힌 세션이 기준 수 이상                       | 같은 글자              | 막힌 세션의 수      |
  | `awaiting-judgment`     | 막은 횟수가 1 이상                             | 같은 글자              | 막은 횟수           |
  | `never-hit`             | 막은 횟수가 센 0이고 돈 횟수가 1 이상          | 같은 글자              | 돈 횟수             |
  | `nothing-to-see`        | 막은 횟수가 0이고 훅 기록에 건너뛴 줄만 있다   | 같은 글자              | 건너뛴 수           |
  | `no-record`             | 시험 줄을 뺀 거절 줄도 훅 기록의 줄도 없다     | 같은 글자              | `null`              |
  | `watching`              | 훅 기록에 못 본 줄만 있다                      | `watching-errors-only` | 못 본 줄의 수       |
  | `watching`              | 나머지                                         | `watching-other`       | `null`              |
  - `hasRuleLog`가 `false`이면 막은 횟수로 가르는 갈래(위 넷)를 대지 않는다. 막음이 없었는지를 모르기 때문이다. 훅 기록에 대상을 본 줄이 있으면 `watching`과 `watching-other`다

- 줄의 차례와 `daily`는 이 step이 채우지 않는다. `daily`는 빈 배열로 둔다. 뒤의 step이 채운다
- 예상 냄새: `side_effects_in_calculation`: `model`의 함수는 파일을 읽지 않고 로그를 쓰지 않는다. 읽은 값을 인자로 받아 값을 돌려준다
- 예상 냄새: `referential_opacity`: 지금 시각은 인자로 받는다
- 예상 냄새: `long_function`: 잇기 · 세기 · 상태 정하기를 함수로 가른다
- 예상 냄새: `duplicated_source_of_truth`: 갈래를 가르는 기준 숫자는 `status-words.ts`에서만 읽는다. 목록에 넣지 않는 이름은 위 상수에서만 읽는다
- 예상 냄새: `repeated_switches`: 「목록에 넣지 않는 이름인가」를 묻는 곳은 함수 하나다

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
