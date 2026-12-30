# Step 5: day-extras

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-188 · AC-189 · 「범위」의 「어긋난 작업」의 뜻 · 「상황별 동작」의 「작업이 끝났는지 보인다」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-12 · 「세는 법」의 「판정은 부른 번호와」 · 「작업이 도는지는」으로 시작하는 줄
- apps/playback/server/src/model/day.ts · apps/playback/server/src/model/works.ts · apps/playback/server/src/model/rule-rows.ts의 판정을 하나로 줄이는 자리 · apps/playback/server/src/model/status-words.ts의 문턱 시간 · apps/playback/server/src/model/day.test.ts
- .claude/rules/typescript.md · .claude/rules/secrets.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-189, AC-10 · AC-60의 서버 쪽

## 작업

- `buildDay`가 `judgments`와 `now`를 더 받는다. `running`: 그 작업의 마지막 행동(고른 날 뒤의 것도 본다)이 `now`에서 문턱 시간 안이고, 그 작업에 `merge`를 만든 행동이 없다(어느 날의 것이든). 마지막 행동의 때는 부른 때와 결과가 온 때 가운데 늦은 것이다. 문턱은 `status-words.ts`의 있는 값을 쓴다
- `violations`: 결과가 「어김」인 판정이다. 그날에 든 것만 싣는다. 같은 판정이 다시 적힌 것은 `rule-rows.ts`가 줄이는 법을 꺼내 같이 쓴다. [장치]의 어김 수와 같은 것을 센다. 뒤의 다른 판정에서 「지킴」이 나와도 앞의 위반은 그때 일어난 일이라 그대로 싣는다. 때의 차례다
- `buildDay`에는 이 프로젝트의 판정만 넘긴다. 가르는 것은 `day-routes.ts`가 한다. 이 프로젝트의 판정인지는 판정의 세션이 이 프로젝트의 파일에 있는지로 먼저 본다. 세션이 없는 줄은 레포 이름이 본 클론의 이름과 같고 이름이 같은 본 클론이 하나일 때만 넣는다
- 작업은 판정의 브랜치로 찾는다. `works.ts`가 브랜치를 작업에 잇는 법(트랙 · 앞 이름의 브랜치)을 꺼내 같이 쓴다. 브랜치가 없거나 기준 브랜치면 그 세션이 판정 앞에 마지막으로 한 행동의 작업이다. 그 작업이 그날에 없으면 `work`는 `null`이다. 이름이 비슷하다고 잇지 않는다(R-12)
- `drifted`는 또 막힘이나 위반이 있으면 `true`다. 함수에 적힌 한계 문장을 지금에 맞게 고친다. 훅 막음의 수에는 위반을 더하지 않는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: `long_function`: 위반을 잇는 것은 `model/day-violations.ts`로 낸다. `duplicated_code`: 브랜치를 작업에 잇는 법을 두 번 쓰지 않는다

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
