# Step 5: rule-files-source

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「세션 기록에 나온 레포의 폴더가 지워졌다」 · 「규칙 기록 · 훅 기록 · 세션 기록의 레포 이름이 다르다」 · 「수용 조건」의 AC-36
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-9 · 「코드 지도」의 `apps/playback/server/src/sources/rule-files.ts` 줄
- .claude/rules/rule-writing.md(규칙 줄의 꼴과 머리 칸). 읽기만 한다
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-36의 재료(레포마다 규칙 id의 목록) · AC-2의 재료(기록이 없어도 규칙 파일에 있는 규칙이 목록에 오른다). 꼭 지킬 규칙과 권함의 구분도 여기서 읽는다

## 작업

- `apps/playback/server/src/sources/rule-files.ts`를 만든다
  - `findRepoRoot(startFolder: string, home: string): Promise<string | null>`: 그 폴더에서 위로 올라가며 `.claude/rules` 폴더가 있는 첫 폴더를 낸다. 없으면 `null`이다. 홈 폴더(`home`)와 그 위는 레포로 보지 않는다. 사용자 공통 규칙이 홈 폴더의 `.claude/rules`에 있을 수 있어, 거기까지 올라가면 레포가 아닌 곳에서 연 세션이 홈 폴더를 레포로 잡고 그 폴더 이름(사용자 이름)이 레포 이름으로 보인다. 시작한 폴더가 지워졌어도 있는 윗폴더에서 이어 찾는다
  - `readRuleFiles(repoRoot: string): Promise<RepoRules | null>`: 폴더가 지워졌거나 못 읽으면 `null`이다
  - `type RepoRules = { repo: string; root: string; rules: { id: string; strength: "must" | "recommended"; file: string }[] }`. `repo`는 `root`의 폴더 이름이다
- 규칙 줄을 읽는 법
  - `<repoRoot>/.claude/rules/` 바로 아래의 `*.md`만 읽는다
  - 규칙 줄은 `- **[<id>]**`로 시작하는 줄이다. `<id>`는 영어 소문자 · 숫자 · `-`만으로 된 글자다. 한글이나 빈칸이 든 대괄호(`[셸 · 검증]`)는 규칙 id가 아니다. 그 줄은 목록에 넣지 않는다
  - id 바로 뒤에 `(권함)`이 있으면 `recommended`, 없으면 `must`다. `(사람)` 표시는 구분에 쓰지 않는다
  - 파일 머리(`---` 사이)의 `enforced:` 항목의 `id`도 규칙이다. 구분은 `must`다. `retired:`에 든 id는 목록에 넣지 않는다
  - 코드 울타리(` ``` `) 안의 줄과 표의 칸 안의 글은 규칙 줄로 읽지 않는다
  - 한 레포의 두 파일에 같은 id가 있으면 먼저 읽은 파일의 것 하나만 넣는다. 파일은 이름 차례로 읽는다. 한 파일 안에서는 머리의 `enforced:`가 먼저고 본문이 그다음이다. 한 파일의 `retired:`에 든 id는 다른 파일에 있어도 넣지 않는다
  - `file`은 파일 이름이다(폴더를 뺀다)
  - 폴더는 읽히는데 규칙 파일 하나를 못 읽으면 `null`을 낸다. 목록의 일부만 내면 빠진 규칙이 없는 규칙으로 보인다
- 작업 폴더의 파일을 읽기만 한다. 깃 명령을 부르지 않는다. 고친 때를 깃 이력에서 읽는 것은 뒤의 PR이 한다
- 머리 칸은 YAML 라이브러리를 더하지 않고 읽는다. `enforced:`와 `retired:`의 꼴은 `.claude/rules/rule-writing.md` 「머리 칸」에 있고, 이 레포의 규칙 파일들이 실제 보기다
- 예상 냄새: `long_function`: 머리 칸을 읽는 것과 본문의 규칙 줄을 읽는 것을 가른다
- 예상 냄새: `speculative_generality`: 규칙 줄의 글 · 이유 · 장치 칸은 읽어 담지 않는다. 첫 PR은 id와 구분만 쓴다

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
