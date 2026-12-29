# Step 7: rule-rows

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「규칙 기록 · 훅 기록 · 세션 기록의 레포 이름이 다르다」 · 「세션 기록에 나온 레포의 폴더가 지워졌다」 · 「세션이 시작한 작업 폴더가 임시 폴더다」 · 「수용 조건」의 AC-3, AC-4, AC-6, AC-36, AC-39, AC-41
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/server/src/model/rules.ts` 줄 · 「화면이 부르는 경로」의 `GET /api/rules` 줄과 `GET /api/rules/rule/<규칙 id>` 줄
- apps/playback/server/src/model/rules.ts · apps/playback/server/src/model/status-words.ts(앞 step이 만든 것)
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-3, R-4, R-5, R-12, R-14 · 「세는 법」
- apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/sources/hook-log.ts · apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/rule-files.ts(이 step이 받는 값의 타입)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-3(위반율의 분모) · AC-4(한 번 부른 판정은 하나) · AC-6(꼭 지킬 규칙과 권함을 따로) · AC-36(같은 규칙 id는 한 줄, 레포마다 수) · AC-39 가운데 판정 줄(시험을 따로) · AC-41(일 기준은 레포와 브랜치). 분모가 틀리면 위반율이 규칙을 뺄 근거로 잘못 쓰인다

## 작업

- `apps/playback/server/src/model/rules.ts`에 더한다
  - `buildRuleRows(input: { judgments: Judgment[]; loads: Load[]; repoRules: RepoRules[]; sessions: SessionFacts; repoOf: (line: { repo: string; session: string | null }) => string }): { rows: RuleRow[]; undividedLines: number; totals: RulesResponse["judgments"]; details: Map<string, RuleCounts> }`
  - `type RuleCounts = { judgments: Judgments; rates: { byJudgment: Ratio; byWork: Ratio }; byRepo: RepoCounts[]; pairs: { id: string; together: number }[] }`
- 목록에 오르는 글 규칙: 레포들의 규칙 파일에 있는 id와, 판정 줄에 나온 id를 모은다. 같은 id는 한 줄이다. 판정 줄에만 있는 id의 `strength`는 `null`이다. 레포마다 구분이 다르면 줄의 `strength`는 `must`다
- 판정을 세는 법
  - 한 번 부른 판정은 `call` · `session` · `nth`가 같은 줄들이다. 그 안에서 같은 규칙의 줄이 여럿이면 판정 하나다. 결과는 어김이 하나라도 있으면 어김이다
  - `JudgmentCounts`의 넷은 판정의 수다(줄의 수가 아니다)
  - 셀 판정이 하나도 없는 자리는 `{ none: "no-record" }`다. 넷이 다 0인 값으로 내지 않는다(R-4). 자리는 셋이다: 규칙 하나의 `judgments` · 레포마다의 `judgments` · 합계의 `must`와 `recommended` 각각
  - 판정 기준 위반율: 분자는 어김, 분모는 어김과 지킴의 합이다. 해당없음과 모름은 분모에 넣지 않는다. 분모가 0이면 `{ none: "no-record" }`다
  - 일 기준 위반율: 일 한 건은 레포와 브랜치의 쌍이다. 분모는 그 규칙에 어김이나 지킴 판정이 있는 일의 수, 분자는 어김 판정이 있는 일의 수다. `branch`가 없는 판정 줄은 일 기준에 넣지 않는다. 지시문 파일 이름은 쓰지 않는다
  - 레포는 `repoOf`로 정한다(세션의 작업 폴더에서 찾은 레포의 폴더 이름, 못 찾으면 줄의 `repo`). `byRepo`는 레포마다의 `Judgments`다. 글 규칙의 `byRepo[].blocked`는 `{ none: "no-record" }`다
  - `totals`: 판정을 그 판정 줄의 레포의 규칙 파일이 말하는 구분으로 `must`와 `recommended`에 가른다. 구분을 모르는 판정은 어느 쪽에도 넣지 않는다
  - `pairs`: 한 번 부른 판정에서 이 규칙과 같이 어김이 난 다른 규칙의 id와, 그런 판정의 수다. 수가 큰 차례다
- 시험: 세션이 `SessionFacts`에서 `test: true`인 판정 줄은 위 수에서 빼고 `row.test.judged`에 센다. 단위는 `row.test.blocked`와 같이 기록의 줄이다(`contract.ts`의 주석)
- 글 규칙 줄의 수: `blocked` · `againInSession` · `sessions`는 `{ none: "no-record" }`다. 거절 줄은 훅이 남기고 글 규칙에는 잇지 않는다. `ran` · `skipped` · `unseen` · `blockedRate`는 `null`이다
- 상태를 정하는 법: ARCHITECTURE 「세는 법」 첫 줄의 갈래 가운데 글 규칙에 맞는 것을 위에서부터 대 본다. 실린 기록은 `loads`의 `file`이 `.claude/rules/<규칙이 든 파일>`로 끝나고 레포(`repoOf`)가 같을 때다. 시험 세션의 줄은 갈래를 정하는 데도 쓰지 않는다

  | 갈래(`status`) | 글 규칙이 드는 때               | `reason.key`            | `reason.n`     |
  | -------------- | ------------------------------- | ----------------------- | -------------- |
  | `never-hit`    | 지킴 판정이 1 이상이고 어김이 0 | 같은 글자               | 지킴 판정의 수 |
  | `no-record`    | 판정도 실린 기록도 없다         | 같은 글자               | `null`         |
  | `watching`     | 판정이 없고 실린 기록만 있다    | `watching-loaded-only`  | 실린 줄의 수   |
  | `watching`     | 판정이 모름과 해당없음뿐이다    | `watching-unknown-only` | 그 판정의 수   |
  | `watching`     | 나머지(어김이 있다)             | `watching-other`        | `null`         |

- `undividedLines`: 세션이 없거나 `SessionFacts`에 없는 판정 줄의 수다. 기본 수에는 넣는다
- `pairs`의 수가 같으면 id의 글자 차례다. `byRepo`는 레포 이름의 글자 차례이고, 그 규칙이 규칙 파일에 있거나 판정이 있는 레포를 싣는다. `rows`는 id의 글자 차례다. `details`의 열쇠는 규칙 id다
- 예상 냄새: `side_effects_in_calculation`: `model`의 함수는 파일을 읽지 않고 로그를 쓰지 않는다. 읽은 값을 인자로 받아 값을 돌려준다
- 예상 냄새: `referential_opacity`: 지금 시각은 인자로 받는다
- 예상 냄새: `duplicated_code`: 판정을 「한 번 부른 판정」으로 묶는 코드는 한 곳에 두고 위반율 · 합계 · 쌍이 같이 쓴다
- 예상 냄새: `data_clumps`: `call` · `session` · `nth`는 묶음의 열쇠 하나로 만들어 넘긴다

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
