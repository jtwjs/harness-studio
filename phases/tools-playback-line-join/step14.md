# Step 14: worked-time

## 읽어야 할 파일

- CLAUDE.md
- docs/system/timeline.md의 「3. 구조와 흐름」. 하루의 답을 만드는 차례 2번은 이 step 뒤에 검증 세션이 고친다
- `docs/plans/playback-first-2026-12-29/PRD.md`의 「행동을 작업으로 묶는다」 줄 · 「타임라인을 처음 연다」 줄
- .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/`의 `day-routes.ts` · `model/works.ts`(`findRelatedBranches` · `createWorkNames`) · `sources/session-index.ts` · `sources/file-memory.ts`(`firstFound`) · `routes.ts`의 `indexAll`과 `readAhead`
- 테스트: `day-routes.test.ts`의 「세션 파일을 고친 때가 그 세션이 일한 때와 다른 경우」 · 「그날이 되기 전에 마지막으로 고친 세션 파일이 있는 경우」 · 「전체 색인을 만드는 동안」

## 의도

새 세션 리뷰의 4ef4c7a-1 · 2 · 3을 고친다. 셋 다 본 세션 파일을 고친 때를 그 세션이 일한 때로 써서 난다. 글만 붙어도 고친 때는 늦어지고, 맡긴 에이전트의 행동은 본 파일을 바꾸지 않는다.

1. 앞 이름의 브랜치에서 일한 세션이 전날 끝났으면, 오늘의 `<브랜치>--<phase>` 행동이 그 작업에 들지 않는다. 단계의 답은 합친 키를 써서, 화면이 하루의 답에서 받은 키로 단계를 부르면 404가 난다
2. 마지막으로 일한 날이 가장 늦게 고친 파일의 마지막 행동 날이다. 다른 세션이 더 늦게 일했어도 앞의 날을 연다
3. 맡긴 에이전트만 자정을 넘겨 일하면 자정 뒤의 행동이 어느 날에도 나오지 않는다

## 작업

- 세션의 때는 본 파일과 맡긴 에이전트의 파일을 고친 때 가운데 가장 늦은 것이다. 하루의 답이 읽을 세션을 고를 때와 마지막으로 일한 날을 찾을 때 같은 값을 쓴다
- 마지막으로 일한 날은 맡긴 에이전트의 행동까지 본 가장 늦은 행동의 날이다. 늦은 세션부터 보고, 다음 세션의 때가 지금까지 찾은 날의 시작보다 이르면 멈춘다. 모든 파일을 읽지 않는다
- 하루의 답은 그날 읽은 행동의 브랜치에 앞 이름이 있으면, 앞 이름의 브랜치에서 일한 그 프로젝트의 세션을 모두 같이 읽어 작업을 정한다. 그래야 단계의 답과 키가 같다. 어느 세션인지는 색인에 이미 든 것으로만 찾고, 전체 색인이 끝나기를 기다리지 않는다. 만드는 동안 못 찾은 것은 다 만든 뒤의 알림으로 화면이 다시 받는다
- 하루의 답에 나오는 행동은 지금처럼 그날의 것만이다. 못 읽은 에이전트 기록의 수가 같이 읽은 다른 날의 세션 때문에 늘지 않는지 본다. 늘면 멈추고 알린다
- 새 함수가 `findSessionsOf`와 같은 찾기를 되풀이하지 않게 한다
- 멈춤: 응답의 꼴이나 색인의 꼴을 바꿔야 하면 멈추고 알린다
- 예상 냄새: `duplicated_code`(세션 고르기) · `long_function`(`readDay`)

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
