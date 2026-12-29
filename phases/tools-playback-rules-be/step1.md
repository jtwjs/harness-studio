# Step 1: config

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「규칙 기록 폴더가 없다」 · 「자료 폴더 설정이 레포나 하네스 기록 폴더 안을 가리킨다」 · 「수용 조건」의 AC-24
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1 · 「코드 지도」의 `apps/playback/server/src/config.ts` 줄 · 「도구가 쓰는 것」
- docs/plans/playback-first-2026-12-29/ADR.md: 지휘에게 넘길 줄(자료 폴더의 자리)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-24 가운데 「틀린 설정을 까닭으로 가른다」까지. 넘기기를 눌러 파일이 안 생기는 것은 넘기기가 생기는 PR이 맡는다. 설정 실수가 「기록 없음」으로 보이면 없는 기록을 근거로 규칙을 빼게 된다

## 작업

- 검증 세션이 넘기기 전에 커밋하는 것(구현 세션은 고치지 않는다): 이 step의 테스트 파일 · `apps/playback/server/package.json`의 `test` 스크립트(`bun test`) · `.claude/harness.json`의 `verify.$step.test`에 `apps/playback/server/src` 더하기. 서버의 첫 테스트가 이 step에서 생겨서 여기서 같이 넣는다
- `apps/playback/server/src/config.ts`를 만든다
  - `type Config = { ruleLogDir: string | null; hookLogDir: string | null; sessionLogDir: string | null; dataDir: string; tempRoots: string[] }`
  - `readConfig(env: Record<string, string | undefined>, home: string): Config`. 환경 변수를 스스로 읽지 않고 인자로 받는다
  - `checkFolders(input: {{ config: Config; repoRoots: string[]; hasKnownLines: (key: FolderKey, dir: string) => Promise<boolean> }}): Promise<StatusResponse["folders"]>`. 폴더 넷마다 `FolderState` 하나를 낸다. 차례는 `rule-log` · `hook-log` · `session-log` · `data`다. `setting`은 그 폴더의 환경 변수 이름이고, `path`는 설정이 비었으면 `null`이다
  - `isInside(path: string, root: string): boolean`. 폴더가 다른 폴더의 안인지(같은 폴더도 안이다) 묻는다. 뒤의 step이 시험 세션을 가를 때 같은 함수를 쓴다
- 설정의 이름과 기본값
  - `PLAYBACK_RULE_LOG_DIR`: 기본값이 없다. 비었으면 `unset`이다
  - `PLAYBACK_HOOK_LOG_DIR`: 기본값은 `<home>/.claude/harness-hook-log`다
  - `PLAYBACK_SESSION_LOG_DIR`: 기본값은 `<home>/.claude/projects`다
  - `PLAYBACK_DATA_DIR`: 기본값은 ADR 「지휘에게 넘길 줄」과 ARCHITECTURE 「도구가 쓰는 것」이 정한 자리다. 값을 여기 옮겨 적지 않는다
  - `tempRoots`: 시험을 가르는 임시 폴더의 목록이다. 기본값은 운영체제의 임시 폴더와 `/tmp` · `/private/tmp` · `/var/folders` · `/private/var/folders`다. 환경 변수로 받지 않는다. 테스트는 `Config`를 직접 만들어 넘긴다
- 폴더의 상태를 가르는 차례(위에서부터 처음 맞는 것)
  - 기록 폴더 셋: 설정이 비었다 `unset` → 폴더가 없다 `missing` → 읽을 권한이 없다 `denied` → 그 폴더에 아는 꼴의 줄이 하나도 없다 `no-known-lines` → `ok`
  - 자료 폴더: 경로가 `repoRoots` 가운데 하나의 안이다 `inside-repo` → 경로가 기록 폴더 셋 가운데 하나의 안이다 `inside-records` → `ok`. 자료 폴더는 없어도 `ok`다. 이 step은 자료 폴더를 만들지 않는다
  - 「안」은 심볼릭 링크까지 푼 실제 경로로 견준다. 아직 없는 폴더는 있는 가장 가까운 윗폴더까지 실제 경로로 풀고 나머지 이름을 붙여 견준다. 링크로 레포 안을 가리키는 자료 폴더를 놓치면 뒤의 PR이 레포 안에 파일을 쓴다(R-1). 이름의 앞부분만 같은 다른 폴더(`/a/repo-2`와 `/a/repo`)는 안이 아니다. `isInside`는 그래서 디스크를 읽는다
- 「아는 꼴의 줄」을 가르는 일은 `sources`의 몫이다. `checkFolders`는 폴더마다 「아는 줄이 하나라도 있나」를 묻는 함수를 `input.hasKnownLines`로 받는다. 이 step의 테스트는 가짜 함수를 넘긴다
- 틀린 설정이 있어도 예외를 던지지 않는다. 서버는 켜져 있어야 한다
- 예상 냄새: `referential_opacity`: `process.env` · `os.homedir()`를 함수 안에서 읽지 않는다. `main.ts`가 읽어 넘긴다
- 예상 냄새: `inconsistent_failures`: 폴더의 문제는 예외가 아니라 `FolderState` 값으로만 알린다
- 예상 냄새: `primitive_obsession`: 상태는 `contract.ts`의 `FolderState`를 쓴다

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
