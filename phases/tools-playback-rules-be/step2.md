# Step 2: rule-log-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「거절 줄에 세션 칸이 없다」 · 「수용 조건」의 AC-18, AC-44, AC-45
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-8, R-15, R-16 · 「코드 지도」의 `apps/playback/server/src/sources/rule-log.ts` 줄 · 「세는 법」의 「기록의 줄은 셋으로 가른다」 줄
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-18(깨진 줄을 건너뛰고 센다) · AC-44(아직 읽지 않는 종류의 줄을 종류마다 센다) · AC-45 가운데 거절 줄(모르는 키가 있어도 아는 키로 읽는다). 기록의 꼴이 바뀐 것이 「기록 없음」으로 숨지 않게 한다

## 작업

- `apps/playback/server/src/sources/rule-log.ts`를 만든다
  - `readRuleLog(dir: string): Promise<RuleLog>`
  - `type RuleLog = { denies: Deny[]; judgments: Judgment[]; loads: Load[]; brokenLines: number; unreadKinds: { kind: string; lines: number }[]; first: string | null; last: string | null }`
  - `type Deny = { t: string; atMs: number; repo: string; session: string | null; rule: string; tool: string | null; call: string | null; branch: string | null; dir: string | null; hook: string | null; origin: string | null; harness: string | null }`
  - `type Judgment = { t: string; atMs: number; repo: string; session: string | null; stage: "계획" | "구현"; rule: string; result: "어김" | "지킴" | "해당없음" | "모름"; call: string | null; nth: number | null; branch: string | null }`
  - `type Load = { t: string; atMs: number; repo: string; session: string | null; again: boolean; file: string | null }`
  - 셋은 아는 키만 가진다. 줄에 없는 키는 `null`이다. 줄의 글(`cmd` · `detail` · `where` · `reason` · `trigger`)은 싣지 않는다. `t`는 줄의 글자 그대로이고 `atMs`는 그 시각의 밀리초 값이다. 판정 줄의 `at`은 `stage`에 싣는다. 실림 줄의 `at`이 `다시 실음`이면 `again`이 `true`다
  - `first` · `last`는 깨진 줄을 뺀 모든 줄(신호 줄과 아직 읽지 않는 종류의 줄도 든다) 가운데 가장 이른 시각과 가장 늦은 시각이다. 줄의 글자 그대로 싣는다. 줄이 없으면 `null`이다
  - `unreadKinds`는 종류 이름의 글자 차례로 놓는다. `denies` · `judgments` · `loads`는 읽은 차례(파일 이름 차례, 파일 안에서는 줄 차례)다
- 줄을 셋으로 가른다
  - 깨진 줄: JSON으로 읽히지 않거나, 객체가 아니거나, `at`이나 `t`가 글자가 아니거나, `t`가 시각으로 읽히지 않는 줄이다. `brokenLines`에 센다. 시각이 없는 줄은 어느 기간의 수에도 넣을 수 없다
  - 아직 읽지 않는 종류의 줄: `at`이 `거절` · `계획` · `구현` · `실림` · `다시 실음` · `신호` 밖인 줄이다. `at`의 값마다 `unreadKinds`에 센다. `brokenLines`에는 넣지 않는다
  - 아는 종류의 줄: 모르는 키가 있어도 아는 키로 읽는다. 어디에도 따로 세지 않는다
- `신호` 줄은 아는 종류지만 첫 PR은 쓰지 않는다. 읽고 버린다. `unreadKinds`에 넣지 않는다
- 아는 종류의 줄에서 꼭 있어야 할 키가 없으면 깨진 줄로 센다: 거절 줄 · 판정 줄 · 실림 줄의 `repo`, 거절 줄의 `rule`, 판정 줄의 `rule` · `result`. `source`가 `hook`이 아닌 판정 줄의 `result`가 아는 낱말 넷 밖이어도 깨진 줄로 센다. 꼴이 바뀐 것이 조용히 빠지지 않게 하려는 것이다. 그 밖의 키는 없거나 꼴이 달라도 `null`로 읽는다
- 판정 줄 가운데 `source`가 `hook`인 줄(결과가 `판정 없음` · `답 없음` · `모르는 id`)은 `judgments`에 넣지 않는다. 깨진 줄도 아니다
- 폴더의 `*.jsonl`을 이름 차례로 모두 읽는다. 빈 줄은 건너뛰고 세지 않는다. 마지막 줄이 줄바꿈 없이 끝나고 JSON으로 읽히지 않으면 쓰는 중인 줄로 보고 세지 않는다
- 폴더가 없거나 못 읽으면 예외를 던지지 않고 빈 `RuleLog`를 낸다. 폴더의 상태는 `config.ts`가 가른다
- 서버 로그에는 종류 이름과 수만 쓴다. 줄의 글(`cmd` · `detail` · `where`)을 쓰지 않는다
- 가린 샘플
  - 파일: `<규칙 기록 폴더>/<YYYY-MM>.jsonl`. 한 줄이 JSON 하나다. 줄의 종류는 `at` 키로 가른다
  - 모든 줄의 공통 키: `t`(시각. 시간대가 붙은 ISO 초, 예 `2026-12-01T10:00:00+09:00`) · `repo`(폴더 이름) · `session`(없을 수 있다) · `at` · `commit` · `dirty` · `source` · `harness`(하네스 판. 없을 수 있다)
  - 거절 줄(`at`이 `거절`):
    `{"t":"2026-12-01T10:00:00+09:00","repo":"sample-repo","session":"sess-0001","at":"거절","commit":"0a1b2c3","dirty":false,"source":"hook","harness":"0.0.0","rule":"sample-guard/pattern-a","result":"거절","tool":"Bash","cmd":"<가린 프로그램 이름>","detail":"<가린 상세>","call":"toolu_sample_0001","branch":"feature/sample","dir":"sample-repo","hook":"sample-guard"}`
    - `rule`의 꼴은 셋이다: 훅 이름(`sample-guard`) · `훅/상세`(`sample-guard/pattern-a`) · 막는 패턴의 id(`sample-pattern-id`)
    - `branch` · `dir` · `hook` · `origin`(값 `project`)은 없는 줄이 있다. `call`도 없을 수 있다
  - 판정 줄(`at`이 `계획`이나 `구현`):
    `{"t":"2026-12-01T11:00:00+09:00","repo":"sample-repo","session":"sess-0001","at":"구현","commit":"0a1b2c3","dirty":false,"source":"agent","harness":"0.0.0","call":"agent-sample-01","branch":"feature/sample","nth":1,"model":"<가린 모델 이름>","rule":"sample-rule-id","result":"어김","where":"<가린 자리>","tokens":1000}`
    - `result`는 `어김` · `지킴` · `해당없음` · `모름`이다. `source`가 `hook`인 판정 줄의 `result`(`판정 없음` · `답 없음` · `모르는 id`)는 판정으로 세지 않는다
    - 한 번 부른 판정은 `call` · `session` · `nth`가 같은 줄들이다. `where`만 다른 줄이 같은 규칙에 여럿 있을 수 있다. `tokens` · `cache_read`는 그 묶음의 첫 줄에만 있다
  - 실림 줄(`at`이 `실림`이나 `다시 실음`):
    `{"t":"2026-12-01T09:00:00+09:00","repo":"sample-repo","session":"sess-0001","at":"실림","commit":"0a1b2c3","dirty":false,"source":"hook","file":".claude/rules/sample.md","reason":"<가린 까닭>","trigger":"<가린 경로>"}`
  - 신호 줄(`at`이 `신호`): `{"t":"2026-12-01T09:30:00+09:00","repo":"sample-repo","session":"sess-0001","at":"신호","signal":"<가린 낱말>"}`
  - 아직 읽지 않는 종류의 줄: `at`이 위 여섯 값 밖인 줄(예 `"at":"관측"`). 깨진 줄이 아니다
- 예상 냄새: `leaky_boundary`: 줄의 JSON을 그대로 밖으로 내지 않는다. 이 파일에서 아는 키의 타입으로 바꾼다. 밖에서는 `unknown`을 다루지 않는다
- 예상 냄새: `inconsistent_failures`: 못 읽은 줄은 예외가 아니라 수로만 알린다
- 예상 냄새: `repeated_switches`: 줄의 종류를 가르는 분기는 이 파일 한 곳에만 둔다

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
