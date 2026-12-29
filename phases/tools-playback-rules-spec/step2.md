# Step 2: record-maker

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-1, AC-95, AC-96, AC-109, AC-111, AC-112
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-13, R-16 · 「테스트 전략」 · 「phase 나눔」의 `tools-playback-rules-spec` 줄
- .claude/rules/typescript.md: contract-no-explicit-any, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/tsconfig.json · apps/playback/server/package.json

## 의도

- 채우는 수용 조건: 없음. 「만든 기록 폴더」를 굳힌다. 서버 phase의 테스트와 붙임 phase의 확인이 같은 만든 값을 쓴다
- 굳히는 것: 기록 셋(규칙 기록 · 훅 기록 · 세션 기록)과 규칙 파일의 줄을 만드는 함수와, 붙임 phase가 볼 장면 한 벌

## 작업

- tdd: false. 까닭: 수용 조건을 맡지 않는다. 시험 자료를 만드는 코드다
- `apps/playback/server/fixtures/records.ts`를 만든다. `src` 밖에 둔다. `apps/playback/server/tsconfig.json`의 `include`에 `fixtures`를 더해 타입 검사를 받게 한다
- 내보내는 것(이름으로 내보낸다)
  - `denyLine(over?: Partial<DenyLine>): string` · `judgeLine(over?): string` · `loadLine(over?): string` · `signalLine(over?): string`: 규칙 기록의 한 줄(JSON 글자)을 낸다. 안 준 키는 아래 가린 샘플의 값으로 채운다. `over`에 `undefined`를 준 키는 줄에서 뺀다
  - `hookLine(over?: Partial<HookLine>): string`: 훅 기록의 한 줄(탭으로 나뉜 글자)을 낸다. `extra?: string[]`를 주면 일곱 칸 뒤에 칸을 더 붙인다
  - `toolUse(over?)` · `toolResult(over?)` · `userText(over?)`: 세션 기록의 한 줄(JSON 글자)을 낸다
  - `ruleFile(lines: { id: string; strength: "must" | "recommended" }[]): string`: 규칙 파일의 글을 낸다. 규칙 줄의 꼴은 `- **[<id>]** <글>`이고 권함은 `- **[<id>]** (권함) <글>`이다
  - `writeRecords(dir: string, records: Records): RecordDirs`: `dir` 아래에 `rule-log/<YYYY-MM>.jsonl` · `hook-log/<YYYY-MM>.tsv` · `sessions/<프로젝트 폴더>/<세션>.jsonl` · `repos/<레포>/.claude/rules/<파일>.md`를 쓰고 네 폴더의 경로를 돌려준다. 달 파일의 이름은 줄의 시각에서 낸다
  - `sampleRecords(now: Date, reposDir: string): Records`: 붙임 phase가 볼 장면 한 벌을 낸다. 시각은 모두 `now`에서 뺀 값으로 낸다. 세션의 작업 폴더는 `reposDir` 아래의 레포 경로다
- `sampleRecords`에 넣을 장면(장면마다 훅 이름과 세션 번호를 따로 써서 서로 섞이지 않게 한다)
  - AC-1: 한 세션에서 같은 훅으로 두 번 막힌 거절 두 줄과 그 세션 기록. 두 줄은 다른 메시지에서 막혔다
  - AC-95: `hook` 키가 없는 거절 줄 셋. 규칙 값은 한 훅의 이름 하나와 그 훅의 `훅/상세` 꼴 둘(상세가 서로 다르다)이다. 셋은 다른 메시지에서 막혔다
  - AC-96과 AC-111: `hook` 키가 없고 규칙 값이 막는 패턴의 id뿐인 거절 줄. 훅 기록에는 그 훅의 줄이 없다. 줄의 수는 이 한 벌의 다른 어느 줄의 막은 횟수보다 크게 한다. 모두 다른 메시지에서 막혔다
  - AC-109: `hook` 키가 없는 거절 줄 둘. 규칙 값은 한 훅의 `훅/상세` 꼴 하나와 그 훅의 이름뿐인 값 하나다
  - AC-112: 한 메시지에서 한 훅의 서로 다른 상세 둘이 같이 막힌 거절 줄 둘. 그 훅의 다른 거절 줄은 없다
  - 목록을 채울 줄: 판정 줄이 있는 글 규칙 둘(하나는 어김과 지킴이 섞였고 하나는 지킴뿐이다), 규칙 파일에만 있고 기록이 없는 글 규칙 하나, 건너뛴 줄만 있는 훅 하나, 대상을 본 줄이 있고 막음이 없는 훅 하나
- 모든 값은 만든 값이다. 레포 이름은 `sample-repo` 같은 지어낸 이름, 세션은 `sess-0001` 같은 번호, 명령과 상세는 `<가린 …>` 꼴이 아니라 뜻 없는 짧은 글자(예 `echo sample`)로 쓴다. 실제 기록에서 옮기지 않는다
- 가린 샘플: 규칙 기록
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
- 가린 샘플: 훅 기록
  - 파일: `<훅 기록 폴더>/<YYYY-MM>.tsv`. 한 줄이 탭으로 나뉜 일곱 칸이다. 머리 줄은 없다
  - 칸: 시각(`2026-12-01T10:00:00`. 시간대가 없는 그 컴퓨터의 시각이다) · 레포(폴더 이름) · 훅 이름 · 결과 낱말 · 걸린 시간(ms) · 상세(200자까지) · 세션
    `2026-12-01T10:00:00<탭>sample-repo<탭>sample-guard<탭>blocked<탭>12<탭><가린 상세><탭>sess-0001`
  - 세션 칸이 `test`이면 시험으로 돈 줄이다. 옛 줄은 세션 칸이 없어 여섯 칸이다
  - 결과 낱말은 영어 소문자 토큰이다. 예: `pass` · `blocked` · `ask` · `warn` · `skip` · `error` · `unknown`
- 가린 샘플: 세션 기록
  - 파일: `<세션 기록 폴더>/<프로젝트 폴더>/<세션>.jsonl`. 한 줄이 JSON 하나다. 서브에이전트의 기록은 `<세션>/subagents/` 아래의 `*.jsonl`이다
  - 에이전트의 줄: `{"type":"assistant","sessionId":"sess-0001","cwd":"/work/sample-repo","gitBranch":"feature/sample","timestamp":"2026-12-01T01:00:00.000Z","message":{"id":"msg_sample_01","content":[{"type":"tool_use","id":"toolu_sample_0001","name":"Bash","input":{"command":"<가린 명령>"}}]}}`
    - 한 메시지(`message.id`가 같다)가 여러 줄로 나뉘어 적힐 수 있다. 한 메시지에서 같이 부른 호출은 `message.id`가 같은 `tool_use`들이다
  - 결과의 줄: `{"type":"user","sessionId":"sess-0001","cwd":"/work/sample-repo","timestamp":"2026-12-01T01:00:01.000Z","toolUseResult":{},"message":{"content":[{"type":"tool_result","tool_use_id":"toolu_sample_0001","is_error":true}]}}`
  - 사람이 친 줄: `{"type":"user","sessionId":"sess-0001","cwd":"/work/sample-repo","timestamp":"2026-12-01T01:00:05.000Z","message":{"content":[{"type":"text","text":"<가린 글>"}]}}`. `isMeta`가 `true`인 줄과 `toolUseResult`가 있는 줄은 사람이 친 줄이 아니다. `message.content`가 문자열인 줄도 있다
  - `timestamp`는 UTC다. 세션이 시작한 작업 폴더는 그 파일에서 `cwd`가 있는 첫 줄의 값이다
- 예상 냄새: `long_parameter_list`: 줄을 만드는 함수는 인자 하나(`over`)만 받는다
- 예상 냄새: `duplicated_code`: 공통 키를 채우는 코드는 한 곳에 둔다
- 예상 냄새: `referential_opacity`: `sampleRecords`는 지금 시각을 스스로 읽지 않고 인자로 받는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `bun -e "import {sampleRecords,writeRecords} from './apps/playback/server/fixtures/records.ts'; import {mkdtempSync} from 'node:fs'; import {tmpdir} from 'node:os'; import {join} from 'node:path'; const d=mkdtempSync(join(tmpdir(),'pb-')); const r=writeRecords(d,sampleRecords(new Date(),join(d,'repos'))); console.log(Object.keys(r).length)"` 종료 0

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-spec/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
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
