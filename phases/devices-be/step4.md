# Step 4: hook-list-in-period

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-18 · AC-31 · AC-42 · AC-74 · AC-116 · AC-121 · AC-127 · AC-128 · AC-194
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상세 설계」의 API 표에서 `GET /api/rules`로 시작하는 줄 · 「불변 규칙」에서 `nextCounts`가 든 줄
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/routes.ts` · `apps/playback/server/src/model/hook-rows.ts` · `apps/playback/server/src/model/rows.ts`의 `orderRows`
- 지금 동작을 단언하는 테스트: `apps/playback/server/src/routes.test.ts` · `apps/playback/server/src/rule-records.test.ts` · `apps/playback/server/src/model/rows.test.ts`

## 의도

- 채우는 수용 조건: AC-18 · AC-31 · AC-42 · AC-74 · AC-116 · AC-121 · AC-127 · AC-128 · AC-194 — 고른 기간과 프로젝트의 목록을 낸다. AC-42는 훅이 돈 횟수를 프로젝트와 기간으로 셀 때 본다

## 작업

- `readRules(logs, range)`: devices-spec이 둔 새 칸을 모두 채운다. 막음 · 돈 횟수 · 세션 안 거듭 · 막은 비율 · 막은 때 · 다음 차례는 고른 기간과 프로젝트 안의 것만 센다. `blockedEver`만 읽은 기록 전체다. 기간이 없으면 전체가 곧 고른 기간이다
  - `noProjectBlocks`: 프로젝트를 고르지 않았으면 프로젝트를 모르는 막음은 줄의 수에서 빼고 여기에 센다
  - 다음 차례의 합은 줄마다의 합을 더한 것이다. 한 메시지에서 같이 막힌 호출은 한 번이다
- 훅 줄의 차례: 어긋난 작업이 많은 것, 막음이 많은 것, 이름의 차례다. 맨 끝은 `hook-outside`, 그다음 `hook-unknown`이다. 글 규칙 줄의 차례는 지금대로 두고 훅 줄의 뒤에 온다
- 기간에 기록이 없던 때만 있으면 수는 `no-record`이고 0이 아니다. 모르는 프로젝트는 404다
- 날짜 띠(`activity.ts`)는 부른 번호가 없는 거절 줄을 막힌 결과와 이은 막힘도 센다. 이은 거절 줄은 부른 번호가 있는 거절 줄처럼 본다. 막힌 결과로만 아는 막힘은 지금처럼 세지 않는다
- 규칙 기록에 줄이 없어도 훅 기록에 막음이 있으면 훅의 막은 횟수를 센다. 막음 기록의 시작은 `firstBlockMsOf` 하나로 정한다. 부른 번호가 없는 훅 기록의 막음은 어디에도 세지 못하니 `firstBlockMsOf`도 보지 않는다. 기간이 그 시작보다 앞에서 끝나면 막음 · 세션 · 어긋난 작업의 칸이 `no-record`다. 돈 횟수의 칸은 훅 기록의 첫 줄로 같은 것을 정한다
- `buildHookRows`의 인자: `hasRuleLog`를 지우고 `firstBlockMs` · `projectOf(session)`(모르면 `null`) · `scope: { project, range }` · `drifts: HookDrift[]`(고른 프로젝트들의 것을 이은 목록)를 받는다. `noProjectBlocks`도 낸다. 기간이 없으면 `range`는 모든 때다
- 줄이 있는 훅: 고른 프로젝트에서 언제든 돌았거나 막은 훅이다. 기간에 없으면 수가 0이다. 프로젝트를 고르지 않았으면 읽은 기록의 모든 훅이다
- 프로젝트를 고르지 않았으면 돈 횟수에는 프로젝트를 모르는 줄도 넣는다. 막음에서만 뺀다. 시험 세션의 막음은 `noProjectBlocks`가 아니라 `test`에 센다
- `blockedEver`는 고른 프로젝트의 모든 때다. 프로젝트를 모르는 막음은 여기에도 없다. `hook-outside`와 `hook-unknown`은 `null`이다
- 상태와 까닭(`status` · `reason`)은 기간과 상관없이 고른 프로젝트의 모든 때로 정한다. 글 규칙의 줄과 판정의 합은 이 PR에서 기간으로 가르지 않는다
- 다음 차례의 합에는 「하네스 밖의 훅」과 「훅 모름」도 든다. 거절 줄이 없는 막힘의 다음 차례도 정해야 하니, 다음 차례를 정하는 함수가 `HookBlockRecord`를 받게 한다. step 5의 장면이 같은 함수를 쓴다. `NEXT_ORDER`를 `NextKey`를 적은 차례로 고친다
- 줄의 차례: 훅, `hook-outside`, `hook-unknown`, 글 규칙이다
- 세션 기록의 폴더를 읽지 못하면 프로젝트를 고르지 않은 목록은 지금처럼 답하고, 어긋난 작업은 `no-record`다. 프로젝트를 고른 목록은 [작업]의 경로와 같은 오류다
- 시간: 하네스의 30일 목록이 서버를 켠 뒤 두 번째 부름부터 2초 안이어야 한다. 검증 세션이 재고, 넘으면 멈춘다. 프로젝트 찾기와 막힘 잇기를 목록 전체에서 한 번만 한다. `createSessionLookup`의 `withCopies`가 새로 든 세션만 묻게 고쳐도 된다. 메모리에 담아 두는 코드는 더하지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `flag_driven_generality`: 기간이 없는 때를 위한 갈래를 따로 만들지 않고 범위 하나로 센다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: 바뀐 부분만 도는 `.claude/harness.json`의 `$step.test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 「경계 · 의존 방향」, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/devices-be/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다. 실제 기록의 꼴이 더 필요하면 멈추고 검증 세션에 가린 샘플을 달라고 한다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
- git에 없는 `.claude/reports/`와 `.claude/design/`의 그림 · 캔버스 사본을 지우거나 옮기거나 커밋하지 않는다.
