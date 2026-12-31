# Step 5: hook-detail-and-scenes

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-1 · AC-95 · AC-109 · AC-112 · AC-115 · AC-122 · AC-154 · AC-214 · AC-216 · AC-217
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상세 설계」의 API 표에서 `GET /api/rules/rule`로 시작하는 줄
- docs/plans/playback-first-2026-12-29/PRD.md: 「상황별 동작」에서 「거절 줄에 부른 번호가 없」 · 「훅 둘 이상이 행동 하나를」 · 「훅의 장면에 막은 패턴을」로 시작하는 줄
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/model/scenes.ts` · `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/scene-source.ts`(`nextOf`를 같이 쓴다)
- 지금 동작을 단언하는 테스트: `apps/playback/server/src/model/scenes.test.ts` · `apps/playback/server/src/scene-source.test.ts` · `apps/playback/server/src/routes.test.ts`

## 의도

- 채우는 수용 조건: AC-1 · AC-95 · AC-109 · AC-112 · AC-115 · AC-122 · AC-154 · AC-214 · AC-216 · AC-217 — 훅의 상세와 막힌 장면을 고른 기간에서 낸다

## 작업

- 장면은 `HookBlockRecord`마다 하나다. 거절 줄이 없는 막힘도 장면이 되고 막은 패턴은 빈 글자다. 다음 차례는 「같은 훅」의 열쇠로 가른다. 훅 둘이 같이 막은 행동에서 하나에만 또 막히면 그 훅은 `blocked-again`, 다른 훅은 `blocked-other`다
- `Scene`의 `project` · `work` · `targetName` · `guessed`를 채운다. 명령의 원문과 안내 글은 답에 넣지 않는다. 셸 명령이면 `targetName`은 `null`이다
- 훅의 `byProject`에 막음과 어긋난 작업을 프로젝트마다 준다. 막음이 0이어도 그 훅이 돈 프로젝트는 준다. 막음이 많은 것부터다. 이제 쓰지 않는 `blockedByRepo`는 지운다
- `GET /api/rules/hook-outside`와 `hook-unknown`의 상세를 고른 기간으로 낸다. 둘 다 `patterns` · `nextCounts` · `byProject`가 `null`이다
- `buildScenes({ counted, blocks, facts, callOf })`는 장면의 배열만 낸다. `counted`는 그 줄에 센 막힘, `blocks`는 이은 모든 막힘이다. 같이 막힌 수와 몇 번째인지는 `blocks`에서 세어, 고른 기간 밖의 앞선 막힘도 번째에 든다. 거절 줄로만 보던 `rowOf` · `denyOfCall` · `sessions` 인자는 지운다
- `createCallReader(ranges, now)`: `createFollowUpOf`를 대신한다. 부른 번호로 그 행동의 다음 차례 · 도는 중인지 · 도구 · 브랜치 · `targetName` · 같은 메시지의 호출 수 · 프로젝트 · 작업을 준다. 읽은 기록에 없으면 `null`이다. `countNexts`의 `followUpOf`에도 이것을 넘긴다
- `patternCounts({ blocks, facts })`: 같은 훅이 같은 행동을 막은 거절 줄이 둘이면 앞의 것의 패턴만 센다. 실제 기록에는 규칙 값이 다른 그런 줄이 없다
- 거절 줄이 없으면 도구와 브랜치는 행동에서, 때는 막힘의 때에서 얻는다. `repo`는 그 세션의 레포 이름이고, 모르면 프로젝트의 `key`, 그것도 모르면 빈 글자다
- 시험 세션의 막힘은 장면에 넣지 않는다. 줄의 `test`가 센다. `Scene`의 `test`는 늘 `false`가 된다. 계약에서 지우는 것은 두 갈래를 합친 뒤 한다
- 훅의 `byRepo`는 빈 배열이다. `hook-outside`의 줄은 늘 있으니 막힘이 없어도 200이고 장면이 비어 있다. 고른 프로젝트의 목록에 줄이 없는 훅은 404다
- 세션 기록의 폴더를 읽지 못해 프로젝트를 가를 수 없으면, 프로젝트를 고르지 않은 목록과 상세는 거절을 모두 센다. `noProjectBlocks`는 0이고 어긋난 작업은 `no-record`다. 0으로 보이면 막지 않은 것으로 읽힌다
- `GET /api/scenes/:call/source`도 이은 막힘에서 찾는다. 거절 줄이 없는 막힘과, 부른 번호 없이 막힌 결과와 이은 거절 줄도 글을 낸다. 결과의 `ruleValue`는 거절 줄이 없으면 빈 글자다. 다음 행동이 막혔는지도 이은 막힘으로 본다
- `readRanges`와 거기서만 쓰는 코드는 지운다. 테스트는 `readRangesWith`를 쓴다
- 글 규칙의 상세는 이 PR에서 기간으로 가르지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `leftover_code`: `blockedByRepo`와 거절 줄만 보던 `nextOf`의 갈래를 남기지 않는다. `long_function`: `buildScenes`에 새 칸을 만드는 코드를 붙이지 않고 나눈다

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
