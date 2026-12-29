# Step 11: playback-routes

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「상황별 동작」의 행 「규칙 기록 폴더가 없다」 · 「세션 기록에 나온 레포의 폴더가 지워졌다」 · 「세션 기록이 없어 시험인지 가리지 못한다」 · 「규칙 기록이나 훅 기록의 폴더는 읽히는데 그 안의 파일 하나를 읽지 못한다」 · 「수용 조건」의 AC-18, AC-44, AC-45, AC-127, AC-131
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」의 R-1, R-3, R-8, R-10 · 「코드 지도」의 `apps/playback/server/src/routes.ts` 줄 · 「화면이 부르는 경로」의 「들어오는 PR」이 「첫째」인 줄 · 「요청 하나 따라가기」
- apps/playback/server/src/main.ts · packages/core/src/start-server.ts
- apps/playback/server/src/config.ts · apps/playback/server/src/sources/ 아래 넷 · apps/playback/server/src/model/ 아래 다섯(앞 step들이 만든 것)
- apps/playback/server/src/contract.ts(화면이 받는 꼴. 이 파일은 고치지 않는다)
- apps/playback/server/fixtures/records.ts(만든 기록의 줄을 내는 함수. 줄의 꼴은 이 파일이 내는 것과 같다)
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log, secret-env-only, secret-public-env, secret-env-files. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다

## 의도

- 채우는 수용 조건: AC-18 · AC-44 · AC-45의 「상태에 보인다」(읽은 수가 `GET /api/status`에 나온다) · AC-127(목록에 넣지 않은 훅의 이름과 줄 수가 `GET /api/status`에 나온다) · AC-131의 「상태에 보인다」(못 읽은 파일의 수가 `GET /api/status`에 나온다). 그리고 앞 step들이 맡은 수용 조건의 값이 경로의 응답으로 나가게 잇는다. 이 step 뒤에 서버 phase의 수용 조건이 만든 기록 폴더 하나로 경로에서 확인된다

## 작업

- `apps/playback/server/src/routes.ts`를 만든다
  - `createHandler(deps: { config: Config; home: string; now: () => Date }): (request: Request) => Promise<Response | null>`
  - 경로 여섯: `GET /api/status` · `GET /api/rules` · `GET /api/rules/rule/<규칙 id>` · `GET /api/rules/hook/<훅 이름>` · `GET /api/rules/hook-unknown` · `GET /api/scenes/<부른 번호>/source`. 응답의 꼴은 `contract.ts`다
  - `/api/`로 시작하지 않는 경로는 `null`을 낸다. `/api/`로 시작하는데 위 여섯이 아니면 404와 `{"error":"not-found"}`다. `GET`이 아니면 400과 `{"error":"bad-request"}`다
  - 주소의 규칙 id · 훅 이름 · 부른 번호는 주소 글자를 풀어(`decodeURIComponent`) 쓴다. 풀 수 없으면 400이다. 목록에 없는 id와 이름은 404다
- `apps/playback/server/src/main.ts`를 고친다: 환경 변수와 홈 폴더를 읽어 `readConfig`에 넘기고, `createHandler`의 값을 `startServer`의 `handle`에 넘긴다. 포트는 지금 그대로다
- 요청 하나에서 하는 일(읽기는 이 파일이 `sources`를 불러 하고, 세기는 `model`이 한다)
  1. 기록 셋을 읽는다. 규칙 기록과 훅 기록의 `unreadableFiles`가 0보다 크면 `StatusResponse.unreadableFiles`에 그 폴더의 열쇠와 수를 싣는다. 세션 기록은 두 가지만 읽는다: 거절 줄에 나온 세션은 끝까지(`readSession`), 규칙 기록과 훅 기록에 나온 그 밖의 세션은 작업 폴더만(`readStartFolder`)
  2. 세션마다 시험인지 가른다: 작업 폴더가 `config.tempRoots` 가운데 하나의 안이면 시험이다. 「안」은 `config.ts`가 폴더를 견주는 법과 같은 함수로 본다
  3. 세션들의 작업 폴더에서 레포를 찾아(`findRepoRoot`. 홈 폴더는 `createHandler`가 `deps.home`으로 받는다) 규칙 파일을 읽는다. 시험 세션의 작업 폴더에서는 레포를 찾지 않는다. 시험에 쓴 임시 폴더의 규칙이 목록에 오르지 않게 하려는 것이다
     - 작업 폴더가 지워졌고 레포도 찾지 못했으면 그 작업 폴더의 이름(`basename`)을 `StatusResponse.unreadableRepos`에 싣는다. 찾은 레포의 규칙 파일을 읽지 못했으면(`readRuleFiles`가 `null`) 그 레포의 폴더 이름을 싣는다. 같은 이름은 한 번이고 글자 차례다. 작업 폴더가 남아 있는데 레포가 아니면 싣지 않는다
     - `repoOf`는 세션의 작업 폴더에서 찾은 레포의 폴더 이름을 내고, 못 찾았으면 줄의 `repo`를 낸다. 장면의 `repo`도 이 값으로 싣는다. 장면과 `byRepo`가 같은 이름을 낸다
  4. `model`의 함수로 줄 · 장면 · 수를 내고 `orderRows`의 차례로 싣는다. `buildHookRows`의 `hasRuleLog`는 `RuleLog.first`가 `null`이 아닌지다. `buildHookRows`가 낸 `offListHooks`는 `StatusResponse.offListHooks`에 그대로 싣는다. 목록에 넣지 않은 훅의 이름으로 `GET /api/rules/hook/<훅 이름>`을 부르면 404다(목록에 없는 이름이다)
- 상세의 칸
  - 훅: `byRepo`는 `blockedByRepo`, `patterns`는 `patternCounts`의 값이다(`buildScenes`에 넘긴 것과 같은 `rowOf`를 넘긴다). `judgments`와 `rates`는 `null`, `pairs`는 빈 배열이다
  - 글 규칙: `buildRuleRows`의 `details`를 싣는다. `scenes`는 빈 배열, `patterns`는 `null`이다
  - `hook-unknown`: `row`와 `scenes`만 싣는다. `byRepo`와 `pairs`는 빈 배열, `patterns` · `judgments` · `rates`는 `null`이다. 그 줄이 목록에 없으면 404다
- `StatusResponse.undividedLines`는 `buildHookRows`와 `buildRuleRows`가 낸 수의 합이다. `brokenLines`는 규칙 기록과 훅 기록의 합이다
- 요청마다 다시 읽는다. 읽은 것을 요청 사이에 담아 두지 않는다. `StatusResponse.reading`은 첫 PR에서 늘 `false`다. 바뀐 파일만 다시 읽는 것은 색인이 생기는 PR이 한다
- `GET /api/scenes/<부른 번호>/source`: 거절 줄에서 그 부른 번호의 세션을 찾고 `readCallSource`로 원문을 읽어 낸다. 거절 줄에 없는 부른 번호는 404다. 원문을 담아 두지 않고 서버 로그에 쓰지 않는다
- `Measured`: `from`과 `to`는 규칙 기록과 훅 기록을 합친 첫 줄과 마지막 줄의 시각이다. `readAt`은 `now()`다
- 서버 로그(`console.log`): 요청마다 경로의 꼴(예 `/api/rules/hook/:name`)과 걸린 시간만 쓴다. 주소에 든 id · 이름 · 부른 번호와 응답의 값은 쓰지 않는다. 아직 읽지 않는 종류의 줄은 종류 이름과 수만 쓴다
- 이 파일은 도구의 자료 폴더에도 쓰지 않는다. 첫 PR의 서버는 어느 파일도 쓰지 않는다
- 예상 냄새: `side_effects_in_calculation`: 세는 코드를 이 파일에 쓰지 않는다. 이 파일은 읽어서 `model`에 넘기고 응답으로 싸기만 한다
- 예상 냄새: `long_function`: 경로를 가르는 것 · 기록을 읽어 모으는 것 · 응답을 싸는 것을 가른다
- 예상 냄새: `duplicated_code`: 여섯 경로가 같은 「읽어 모으기」를 쓴다. 경로마다 따로 읽지 않는다
- 예상 냄새: `middle_man`: `model`의 함수를 한 줄로 다시 부르기만 하는 함수를 이 파일에 따로 만들지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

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
