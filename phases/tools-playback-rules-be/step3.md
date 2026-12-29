# Step 3: hook-log-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「훅 기록의 결과가 건너뜀이다」 · 「훅 기록의 결과가 오류이거나 모르는 낱말이다」 · 「훅 기록의 세션 칸이 시험 표시다」 · 「플러그인의 것이 아닌 훅의 줄이 훅 기록에 있다」 · 「규칙 기록이나 훅 기록의 폴더는 읽히는데 그 안의 파일 하나를 읽지 못한다」 · 「수용 조건」의 AC-30, AC-45, AC-131
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-8, R-16 · 「코드 지도」의 `apps/playback/server/src/sources/hook-log.ts` 줄 · 「세는 법」의 「훅 기록의 결과는」 줄과 「새 칸을 아는 코드가」 줄
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-45 가운데 훅 기록 줄(칸이 더 있어도 아는 칸으로 읽고 그 줄의 수를 센다) · AC-30의 재료(줄을 대상을 본 줄 · 건너뛴 줄 · 못 본 줄 · 시험 줄로 가른다). 건너뛴 줄을 돈 횟수에 넣으면 막은 비율이 실제보다 낮게 나온다
- AC-131 가운데 기록을 읽는 쪽(못 읽은 파일만 빼고 읽고 그 수를 낸다). 규칙 기록과 훅 기록 둘 다다. 한 달치가 말없이 덜 세지지 않게 한다

## 작업

- `apps/playback/server/src/sources/hook-log.ts`를 만든다
  - `readHookLog(dir: string): Promise<HookLog>`
  - `type HookLog = { lines: HookLine[]; brokenLines: number; widerLines: number; unreadableFiles: number; first: string | null; last: string | null }`
  - `type HookLine = { at: string; atMs: number; repo: string; hook: string; outcome: HookOutcome; word: string; session: string | null; test: boolean }`
  - `type HookOutcome = "passed" | "blocked" | "asked" | "noticed" | "skipped" | "unseen"`
- 결과 낱말을 가르는 표를 이 파일에 한 곳 둔다. 표에 없는 낱말은 모두 `unseen`이다. 낱말의 앞 글자로 짐작해 가르지 않는다. `no`로 시작하는 낱말도 하나씩 표에 적는다(`notice`는 알림이고, `nofmt` · `nopython` · `noyaml`은 못 본 줄이다. 파이썬이나 패턴 파일이 없어 훅이 대상을 못 보고 지나간 줄이다)

  | `outcome` | 뜻               | 결과 낱말                                                                                                                                                                             |
  | --------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `passed`  | 대상을 봤고 통과 | `pass` · `clean` · `formatted` · `paired`                                                                                                                                             |
  | `blocked` | 대상을 봤고 막음 | `blocked`                                                                                                                                                                             |
  | `asked`   | 대상을 봤고 물음 | `ask`                                                                                                                                                                                 |
  | `noticed` | 대상을 봤고 알림 | `warn` · `notice` · `shown` · `injected` · `drift`                                                                                                                                    |
  | `skipped` | 건너뜀           | `skip`(상세 칸이 `error`가 아닐 때) · `excluded` · `ignore` · `off` · `nocfg` · `nofile` · `nogit` · `noinput` · `nolist` · `norepo` · `noseat` · `notool` · `notworktree` · `noword` |
  | `unseen`  | 못 봄            | `error` · `unknown` · `badinput` · `nofmt` · `nopython` · `noyaml` · 상세 칸이 `error`인 `skip` · 표에 없는 낱말                                                                      |

- 결과 칸만 보고 가르지 않는다. 결과가 `skip`이고 상세 칸의 글이 `error`와 똑같으면 그 줄은 `unseen`이다(훅이 돌다가 죽은 줄이다). 그래서 가르는 함수는 결과 낱말과 상세 칸을 같이 받는다. 상세 칸은 이 비교에만 쓰고 `HookLine`에 담지 않는다
- 이 표의 낱말은 하네스 플러그인 1.11.1의 훅 코드에서 모았고, 1.14.0의 훅 코드와 실제 기록의 낱말에 견줘 고쳤다(견준 곳: 하네스 쪽, 2026-12-29). 이 파일 머리의 주석에 두 가지를 적는다: 견준 판(1.14.0)과 「하네스의 계약 정본이 나오면 이 표를 거기서 읽는다」. 여섯 `outcome`의 글자는 하네스의 계약도 같이 쓰는 약속이라 바꾸지 않는다. 바꿔야 하면 멈추고 검증 세션에 알린다. 판이 오르면 낱말이 늘 수 있고, 늘어난 낱말은 `unseen`으로 간다
- 없어진 훅의 낱말(`nonhuman` · `scoring`)은 표에 넣지 않는다. 표에 없는 낱말이라 `unseen`이다
- 대상을 본 줄은 `passed` · `blocked` · `asked` · `noticed` 넷이다. 이 묶음을 묻는 함수 `sawTarget(outcome: HookOutcome): boolean`을 같이 내보낸다
- 칸을 읽는 법
  - 탭으로 나눠 여섯 칸보다 적으면 깨진 줄이다. `brokenLines`에 센다. 시각 칸이 시각으로 읽히지 않아도 깨진 줄이다
  - 여섯 칸이면 옛 줄이다. 세션은 `null`이고 깨진 줄이 아니다
  - 일곱 칸보다 많으면 앞의 일곱 칸으로 읽고 `widerLines`에 센다
  - 세션 칸이 `test`이면 `test`가 `true`이고 `session`은 `null`이다. 세션 칸이 빈 글자면 `session`은 `null`이다
  - `word`는 결과 칸의 글자 그대로다. 걸린 시간과 상세 칸은 `HookLine`에 담지 않는다
  - `first` · `last`는 깨진 줄을 뺀 모든 줄 가운데 가장 이른 시각과 가장 늦은 시각의 글자 그대로다. `lines`는 읽은 차례(파일 이름 차례, 파일 안에서는 줄 차례)다
- 시각 칸에는 시간대가 없다. 서버가 도는 컴퓨터의 시각으로 읽는다. 규칙 기록의 시각(시간대가 붙어 있다)과 밀리초 값으로 견줄 수 있어야 한다
- 폴더의 `*.tsv`를 이름 차례로 모두 읽는다. 빈 줄은 건너뛰고 세지 않는다. 마지막 줄이 줄바꿈 없이 끝나고 여섯 칸보다 적으면 쓰는 중인 줄로 보고 세지 않는다. 폴더가 없거나 못 읽으면 빈 `HookLog`를 낸다
- 폴더는 읽히는데 그 안의 `*.tsv` 하나를 읽지 못하면 그 파일만 빼고 나머지를 읽고, 못 읽은 파일의 수를 `unreadableFiles`에 센다
- `apps/playback/server/src/sources/rule-log.ts`(앞 step이 만든 파일)를 고친다: `RuleLog`에 `unreadableFiles: number`를 더하고 `*.jsonl`에 같은 법으로 센다. 검증 세션이 `rule-log.test.ts`에 이 테스트를 더해 넘긴다. 파일을 읽어 모으는 일이 두 파일에서 같아지면 한 곳으로 모은다(`sources/` 안의 파일 하나)
- 출처 칸(아홉째)은 첫 PR이 읽지 않는다. 그 칸이 있는 줄은 `widerLines`에 든다
- 서버 로그에 상세 칸의 글을 쓰지 않는다
- 가린 샘플
  - 파일: `<훅 기록 폴더>/<YYYY-MM>.tsv`. 한 줄이 탭으로 나뉜 일곱 칸이다. 머리 줄은 없다
  - 칸: 시각(`2026-12-01T10:00:00`. 시간대가 없는 그 컴퓨터의 시각이다) · 레포(폴더 이름) · 훅 이름 · 결과 낱말 · 걸린 시간(ms) · 상세(200자까지) · 세션
    `2026-12-01T10:00:00<탭>sample-repo<탭>sample-guard<탭>blocked<탭>12<탭><가린 상세><탭>sess-0001`
  - 세션 칸이 `test`이면 시험으로 돈 줄이다. 옛 줄은 세션 칸이 없어 여섯 칸이다
  - 결과 낱말은 영어 소문자 토큰이다. 예: `pass` · `blocked` · `ask` · `warn` · `skip` · `error` · `unknown`
- 예상 냄새: `repeated_switches`: 결과 낱말을 가르는 곳은 위 표 하나다. 다른 파일이 낱말(`word`)로 분기하지 않고 `outcome`으로 분기한다
- 예상 냄새: `primitive_obsession`: 밖으로는 낱말 글자가 아니라 `HookOutcome`을 낸다
- 예상 냄새: `leaky_boundary`: 칸의 차례(몇째 칸이 무엇인지)를 이 파일 밖에서 알지 못하게 한다
- 예상 냄새: `duplicated_code`: 폴더의 파일을 이름 차례로 읽고 못 읽은 파일을 세는 코드를 규칙 기록과 훅 기록에 두 번 쓰지 않는다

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
