# Step 6: works

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-7 · AC-8 · AC-170 · AC-171 · AC-172 · AC-173 · 「상황별 동작」의 「행동을 작업으로 묶는다」 · 「작업의 이름을 보인다」 · 「한 세션이 브랜치를 여럿 거쳤다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-12
- apps/playback/server/src/sources/hook-log.ts · apps/playback/server/src/sources/work-log.ts · apps/playback/server/src/contract.ts의 `DayWork`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-7 · AC-8 · AC-170 · AC-171 · AC-172 · AC-173. 세션이 갈려도 한 일을 한 줄로 본다

## 작업

- `apps/playback/server/src/model/works.ts`: `groupWorks({ calls, trackOfCall, titles, baseBranches, day })`: `{ workOf: Map<부른 번호, 작업 열쇠>, works }`. 한 프로젝트의 행동만 받는 순수 함수다. 본 클론을 가르는 일은 `projects.ts`가 앞에서 한다. `calls`는 때의 차례이고 `{ call, session, branch, delegated, atMs }`다. `trackOfCall`은 트랙을 아는 부른 번호만, `titles`는 트랙에서 이름으로 간다. `day`는 `{ fromMs, toMs }`이고 끝은 들지 않는다. `works`는 그날 행동이 있는 작업만, 처음 나온 차례로 낸다. `drifted`와 `unreadAgentFiles`는 뺀 `DayWork`다
- 묶는 차례: ① 그 부른 번호의 트랙이 있으면 그 트랙이다. 없으면 같은 세션의 같은 브랜치에 있는 다른 행동의 트랙을 쓴다. 가까운 앞의 것이고, 앞이 없으면 가장 이른 뒤의 것이다 ② 트랙을 모르고 기준 브랜치에 있으면 세션 하나가 한 줄이고 `kind`는 `session`이다 ③ 나머지는 브랜치다. `<이름>--<phase>`는 그 프로젝트의 기록에 앞 이름의 브랜치가 있으면 그 브랜치의 행동이 든 작업에 넣는다. 그 작업이 트랙이면 트랙이다. 첫 `--`에서 나눈다 ④ 브랜치를 모르면 세션 하나가 한 줄이다. 브랜치의 글자가 `HEAD`면 브랜치 없이 연 폴더라 모르는 것이다. 그대로 두면 상관없는 세션이 작업 하나로 뭉친다
- 행동이 하루에 수천 개다. 행동마다 모든 행동을 훑지 않는다
- 맡긴 에이전트의 행동은 맡긴 행동의 작업에 넣는다. 또 맡긴 것도 끝까지 올라간다. 맡긴 행동을 못 찾으면 보통 행동처럼 묶는다
- 기준 브랜치의 이름은 `apps/playback/server/src/sources/base-branch.ts`의 `readBaseBranches(clone): Promise<string[]>`가 읽는다. 그 레포의 `.claude/harness.json`의 `git.baseBranch`이고, 없거나 못 읽으면 `main`과 `master`다
- 이름의 차례는 트랙의 이름 · 트랙 · 브랜치다. 세션 줄의 이름은 브랜치이고, 브랜치를 모르면 세션 번호다. `nameFrom`은 `session`이다. `key`는 주소에 쓰니 경로를 담지 않는다. 트랙은 `t:<트랙>`, 브랜치는 `b:<브랜치>`, 세션은 `s:<세션>`이다
- 앞날과 뒷날로 이어지는지는 그 작업의 행동이 고른 날 밖에도 있는지로 정한다. 읽은 파일 안에서만 알 수 있다는 것을 함수의 주석에 적는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `long_function`: 묶는 차례 넷을 함수 하나에 `if`로 쌓지 않고 갈래마다 가른다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-day-be/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
