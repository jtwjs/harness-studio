# Step 2: made-events

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-188 · AC-21
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-6 · R-8 · R-16
- apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/model/day.ts의 `recordedValues`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-188. 커밋과 PR의 때는 기록에 따로 없어 명령과 결과에서 알아낸다

## 작업

- `apps/playback/server/src/sources/made-by-command.ts`: `madeByCommand(command: string): MadeKey[]`. 순수 함수다. 셸 글에서 명령의 자리에 온 `git … commit`과 `gh pr create` · `gh pr merge`만 찾는다. 따옴표 안과 여러 줄 입력(heredoc)의 글은 보지 않는다. `git -C <폴더> commit` · `cd … && git commit` · 환경 변수를 앞에 둔 꼴을 알아본다. `git commit-tree` · `--dry-run` · `--help`는 아니다. 셸을 다 풀지 않는다는 한계를 파일 머리에 적는다
- `SessionEvent`의 `call`에 `tried: MadeKey[]`를, `result`에 `recorded: MadeKey[]`를 더한다. `recorded`는 `toolUseResult.gitOperation`에서 온다: `commit`이 있으면 `commit`, `pr.action`이 `created`면 `pr`, `merged`면 `merge`다. 가린 샘플: `{"gitOperation":{"pr":{"action":"created","number":7,"url":"https://example.com/pr/7"}}}`
- `DayAction.made`: 결과가 실패가 아닌 행동에서 `tried`와 `recorded`를 합친 것이다. 결과가 아직 없으면 빈 목록이다. 실제 기록에서 커밋 명령 700여 개 가운데 `gitOperation.commit`이 있는 것은 둘뿐이라 명령을 같이 본다
- `readFirstFacts(file): Promise<{ startFolder: string | null; briefName: string | null }>`: 있던 `readStartFolder`를 바꿔 지시문 파일 이름을 더한다. 부르던 자리도 바꾸고 옛 함수는 남기지 않는다. 사람이 친 첫 글에서 처음 나온 `.md` 경로의 이름만 뽑고 글은 돌려주지 않는다. 없으면 `null`이다
- 명령의 글은 이 함수 밖으로 나가지 않는다. 값으로도 로그로도 남기지 않는다(R-8)
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `primitive_obsession`: 만든 것의 종류는 계약의 `MadeKey`를 쓴다. `repeated_switches`: 명령과 종류를 잇는 표를 한 곳에 둔다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
