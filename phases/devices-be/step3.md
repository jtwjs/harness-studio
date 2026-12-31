# Step 3: drifted-works-by-hook

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-50 · AC-194
- docs/plans/playback-first-2026-12-29/PRD.md: 「키워드」에서 「어긋난 작업」의 뜻
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「불변 규칙」에서 어긋난 작업이 든 줄
- docs/system/works.md: 「불변량」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told · .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type · .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 고칠 것: `apps/playback/server/src/model/range-records.ts` · `apps/playback/server/src/day-routes.ts`
- 따라야 할 꼴: `apps/playback/server/src/model/period-works.ts`

## 의도

- 채우는 수용 조건: AC-50 · AC-194 — 훅마다 어긋난 작업과 살핀 작업을 고른 기간에서 센다

## 작업

- 새 `apps/playback/server/src/model/hook-drift.ts`: 프로젝트 하나의 `readRange` 결과에서 훅마다 `{ hook; drifted: Set<작업>; seen: Set<작업> }`를 낸다. `drifted`는 고른 기간 안에서 그 훅에 막힌 바로 다음 차례에 같은 훅에 또 막힌 작업이고, `seen`은 고른 기간에 그 훅의 훅 기록 줄(결과가 돈 것)이 있는 작업이다. 막은 작업은 늘 `seen`에 든다. 기준 브랜치의 세션은 작업이 아니라 뺀다
  - 묶음: `drifted`가 1 이상이면 `drifted`, 막음이 1 이상이면 `not-drifted`, 아니면 `no-block`
- `day-routes.ts`에 고른 기간의 기록을 모든 프로젝트나 한 프로젝트에서 한 번에 읽는 `readRanges(logs, project | null, range)`를 둔다. 프로젝트 찾기와 막힘 잇기는 한 번만 하고, [작업]의 줄은 만들지 않는다. `createDayReader`가 내는 함수이고, 프로젝트마다 `{ project, read }`를 프로젝트 이름의 차례로 낸다. `project`는 `row.key`, `read`는 `readRange`의 결과다. 모르는 프로젝트는 `"not-found"`, 읽지 못하면 `"unreadable"`이다
  - `hook-drift.ts`는 `gatherHookDrift(read)`와 `hookGroupOf({ blocked, drifted })`를 낸다. 이름을 모르는 훅은 내지 않는다. 작업의 열쇠는 프로젝트가 달라도 같을 수 있어 프로젝트를 넘어 합치지 않는다
- 시간: 하네스의 30일이 서버를 켠 뒤 두 번째 부름부터 2초 안이어야 한다. 검증 세션이 실제 기록과 색인 사본으로 재고, 넘으면 이 step에서 멈춘다. 메모리에 담아 두는 코드를 스스로 더하지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: `query_with_mutation`: 읽는 함수가 담아 둔 값을 바꾸지 않는다. `feature_envy`: 작업을 정하는 일은 `readRange`에 맡긴다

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
