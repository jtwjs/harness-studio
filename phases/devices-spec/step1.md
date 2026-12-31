# Step 1: hook-devices-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상세 설계」의 API 표에서 `GET /api/rules`로 시작하는 두 줄 · 「불변 규칙」에서 「하네스 밖의 훅」 · `nextCounts`가 든 줄
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/contract.ts` · `apps/playback/server/src/routes.ts` · `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/model/hook-rows.ts` · `apps/playback/server/src/model/rule-rows.ts` · `apps/playback/web/src/shared/api/contract.ts` · `apps/playback/web/src/shared/api/index.ts` · `apps/playback/web/src/shared/api/schemas.ts`
- 따라야 할 꼴: `apps/playback/server/src/routes.ts`의 `answerPeriod`(기간을 읽고 400을 내는 법)

## 의도

- 채우는 수용 조건: 없음 — 서버와 화면이 나란히 일할 수 있게 주고받을 꼴을 굳힌다: 기간 · 프로젝트 쿼리, 훅의 묶음 · 어긋난 작업 · 막은 때, 「하네스 밖의 훅」의 경로

## 작업

- 테스트 먼저 쓰지 않는다: 수용 조건을 맡지 않고 계약의 꼴만 굳힌다
- `contract.ts`를 아래처럼 고친다. 설명 주석은 적힌 뜻만 남긴다
  - `RowKind`에 `"hook-outside"`를 더한다. `hook-outside`와 `hook-unknown`은 `id`가 빈 글자이고 `status` · `reason` · `group` · `drifted`가 `null`이다
  - `HookGroup = "drifted" | "not-drifted" | "no-block"`
  - `NextCounts = { next: NextKey; blocked: number }[]`. 상세의 `nextCounts`도 이 타입을 쓴다. 차례는 `NextKey`를 적은 차례(`blocked-again`부터)이고 0인 결과는 없다
  - `RuleRow`에서 `daily`를 빼고 넷을 더한다: `group: HookGroup | null`(훅만) · `drifted: Ratio | null`(훅만. `part`는 이 훅에 또 막힌 작업, `whole`은 고른 기간에 이 훅이 돈 작업) · `blockedAt: string[]`(막음마다 하나이고 이른 것부터. `blocked.value`와 길이가 같다) · `guessed: number`(안내 글로 훅을 가른 막음의 수. `blocked`에 든다) · `byProject: { project: string; blocked: number }[]`(많은 것부터. `project`는 `ProjectRow`의 `key`. 0은 없다) · `blockedEver: Count | null`(훅만. 고른 기간 밖까지 읽은 기록 전체의 막음)
  - `RulesResponse`에 더한다: `project: string | null` · `days: PeriodDays | null` · `lastDay: string | null`(셋 다 쿼리의 값) · `recordedFrom: { blocks: string | null }`(`PeriodResponse`와 같은 뜻) · `nextCounts: NextCounts`(모든 훅 줄의 합) · `noProjectBlocks: number`(프로젝트를 몰라 뺀 막음. `project`를 골랐으면 0)
  - `Scene`에 더한다: `project: string | null` · `work: Pick<PeriodWork, "key" | "name" | "track"> | null` · `targetName: string | null`(`DayAction`과 같은 값. 셸 명령은 `null`) · `guessed: boolean`. 거절 줄이 없는 막힘은 `ruleValue`와 `pattern`이 빈 글자다
  - `RuleDetailResponse`에 `byProject: { project: string; blocked: number; drifted: Ratio }[] | null`(훅만)을 더한다. `byRepo`는 글 규칙만 채우고 훅이면 빈 배열이다
- `routes.ts`: `Route.answer`가 쿼리(`URLSearchParams`)도 받게 한다. `/api/rules`와 그 아래 상세 경로 넷이 같은 함수로 기간과 프로젝트를 읽는다
  - `days`는 1 · 7 · 30, `lastDay`는 `isDay`를 지난 글자, `project`는 `ProjectRow`의 `key`다. `days`와 `lastDay`는 같이 온다. 둘 다 없으면 읽은 기록 전체다. 하나만 있거나 꼴이 틀리면 400 `bad-request`다. 모르는 프로젝트는 404 `not-found`다(devices-be에서 채운다)
  - 새 경로 `GET /api/rules/hook-outside`. 답의 꼴은 `RuleDetailResponse`이고 `patterns` · `nextCounts` · `byProject`는 `null`이다. 줄이 없는 동안에는 404다
- `schemas.ts`를 계약과 같게 고친다(`matching`이 다르면 타입 오류를 낸다). 새 타입 가운데 화면이 쓸 것을 `shared/api`에서 내보낸다
- 껍데기: `rule-records.ts`와 줄을 만드는 코드는 새 칸을 모르는 값(`null` · 빈 배열 · 0)으로 채운다. 진짜 값은 devices-be가 채운다. `daily`를 만들던 코드는 지운다. `daysUntil`은 `model/activity.ts`가 쓰니 남긴다
- `daily`가 사라져 고칠 테스트와 표본(`apps/playback/server/src/model/*.test.ts` · `apps/playback/web/src/shared/test/rule-samples.ts` · `apps/playback/web/src/entities/rule/model/trend-days.ts`와 그 테스트)은 검증 세션이 넘기기 전에 커밋한다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `data_clumps`: 기간과 프로젝트는 늘 함께 다니니 타입 하나로 묶어 넘긴다. `duplicated_code`: 경로 다섯이 쿼리를 저마다 읽지 않게 한 함수로 읽는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: 바뀐 부분만 도는 `.claude/harness.json`의 `$step.test`. 검증 세션이 판정한다
- `git grep -n "DayCount\|dailyBlocked\|daily:" -- apps/playback`이 0줄이다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 「경계 · 의존 방향」, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/devices-spec/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다. 실제 기록의 꼴이 더 필요하면 멈추고 검증 세션에 가린 샘플을 달라고 한다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
- git에 없는 `.claude/reports/`와 `.claude/design/`의 그림 · 캔버스 사본을 지우거나 옮기거나 커밋하지 않는다.
