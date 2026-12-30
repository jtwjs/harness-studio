# Step 8: day-model

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-9 · AC-164 · AC-166 · AC-173 · AC-176 · AC-180
- docs/plans/playback-first-2026-12-29/PRD.md: 「범위」의 「어긋난 작업」의 뜻(제목이 아니라 글자로 찾는다)
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-14 · 「세는 법」의 「또 막힘」 · 「훅에 막힌 행동은」 · 「날은 이 컴퓨터의」로 시작하는 줄
- apps/playback/server/src/model/scenes.ts(다음 행동을 고르는 법) · apps/playback/server/src/model/works.ts · apps/playback/server/src/model/action-stages.ts · apps/playback/server/src/contract.ts의 `DayResponse`
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-164 · AC-176 · AC-180 가운데 타임라인의 답, AC-9 · AC-166 · AC-173의 서버 쪽. 막힘이 어디서 되풀이됐는지를 서버 한 곳에서 정한다

## 작업

- `apps/playback/server/src/model/day.ts`: `buildDay({ project, day, files, denies, hookLines, titles, baseBranches })`: `Omit<DayResponse, "measured">`. 파일을 읽지 않는 순수 함수다
  - `files`는 이 프로젝트의 기록 파일마다 `{ session, agent, delegated, events }`다. `agent`는 본 에이전트면 세션 번호다. `delegated`는 그 파일의 모든 행동에 싣는 값이다. 읽지 못한 파일은 `events`가 `null`이다. `events`는 파일의 줄 차례다
  - `denies`와 `hookLines`는 모든 프로젝트의 줄이다. 치운 훅은 부르는 쪽이 미리 뺐다. 수만 줄이라 행동마다 모두 훑지 않는다
- 같은 부른 번호가 여러 파일에 있으면 하나만 센다. 이어 연 세션과 맡긴 에이전트의 파일에 앞의 줄이 때까지 그대로 복사된다. 본 에이전트의 파일을 먼저 쓰고, 같은 종류끼리는 마지막 줄이 더 늦은 파일을 쓴다. `groupWorks`와 `stageActions`에 넘기기 전에 거른다. 지시도 같은 때의 것은 한 번만 낸다
- 고른 날의 0시부터 다음 날 0시 앞까지 부른 행동만 싣는다. 이 컴퓨터의 시간대다. 단계와 작업은 그날 앞의 행동까지 보고 정한 뒤 자른다
- 막은 훅: 그 부른 번호의 거절 줄로 찾는다. 하나도 없으면 훅 기록에서 결과가 막음이고 출처가 빈 줄로 찾는다. `origin`이 `project`인 거절 줄은 넣지 않는다. 훅 이름을 정하는 법은 `hook-rows.ts`의 `createHookOf`를 쓴다. 한 행동을 훅 둘이 막았으면 `blocks`가 둘이다
- `nextCall`: 막힌 결과를 받은 뒤, 같은 에이전트가 새 메시지에서 부른 첫 호출이다. 그 사이에 사용자가 지시했으면 `null`이다. `scenes.ts`의 `findNext`와 같은 뜻이니 꺼내 같이 쓴다
- `again`: 앞의 막힌 행동의 `nextCall`이 이 행동이고, 둘을 막은 훅이 같다
- `delegated`: 본 에이전트의 행동이면 `null`이다. 맡긴 에이전트의 행동이면 `by`에 맡긴 행동의 부른 번호를 싣는다. 번호를 못 찾았으면 `by`가 `null`이다. 맡긴 행동이 전날의 것이라 이 답의 `actions`에 없어도 번호는 그대로 싣는다
- `waitedForUser`: 그 행동의 결과가 `userDecided`이거나 도구가 `AskUserQuestion`이다. 묻는 도구의 결과에 `permissionDecision`이 없는 줄이 있어 이름도 같이 본다. 결과가 아직이어도 묻는 도구면 `true`다
- `drifted`는 PRD의 뜻대로다. 규칙 위반은 이 phase에서 읽지 않으니 훅의 막힘으로만 정하고, 그 한계를 함수의 주석에 한 줄로 적는다
- `hasStageRecord`: 이 답에 실린 행동의 훅 기록 줄 가운데 단계 칸이 있는 줄이 하나라도 있다. 「모름」이 적힌 줄도 있는 것으로 본다. 다른 프로젝트의 줄은 보지 않는다
- `instructions`: 본 에이전트의 파일에서 그날 사용자가 지시한 때다. 그 파일에서 그 뒤 처음 부른 행동의 작업에 붙인다. 뒤가 없으면 바로 앞 행동의 작업에 붙인다. 때의 차례로 낸다
- 못 읽은 에이전트 기록은 작업마다와 그날의 수를 낸다. 그날에 드는지는 그 세션이 그날 한 행동이 있는지로 본다. 작업은 맡긴 행동의 작업이다. 맡긴 행동을 모르거나 그 작업이 그날에 없으면 그 세션이 그날 처음 한 행동의 작업이다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `long_parameter_list`: 재료를 객체 하나로 받는다. `duplicate_code`: 다음 행동을 고르는 법을 두 번 쓰지 않는다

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
