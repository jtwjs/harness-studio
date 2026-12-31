# Step 1: share-range

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: R-3 · R-7 · R-12
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge · .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/model/day.ts` · `apps/playback/server/src/model/works.ts` · `apps/playback/server/src/model/day-violations.ts` · `apps/playback/server/src/day-routes.ts`의 `readDayAgents`
- 옛 동작을 보는 테스트: `apps/playback/server/src/model/day.test.ts` · `apps/playback/server/src/model/works.test.ts` · `apps/playback/server/src/day-routes.test.ts`. 고치지 않는다

## 의도

- 채우는 수용 조건: AC-191의 바탕. 하루와 기간이 행동 · 막음 · 위반 · 도는 중을 같은 함수로 센다. 하루의 답은 바뀌지 않는다

## 작업

- `buildDay`에서 때의 범위만 보는 부분을 `apps/playback/server/src/model/range-records.ts`의 `readRange`로 옮긴다. 받는 것은 `buildDay`의 값에서 `day` 대신 `range: { fromMs; toMs }`다. 주는 것: 범위 안의 행동(작업 · 결과 · 막음 · 만든 것), 작업의 목록, 지시, 위반, 못 읽은 기록, 도는 작업과 머지한 작업
- `buildDay`는 `readRange`의 값에 단계를 붙여 답의 꼴로 바꾸기만 한다
- `createBlockersOf` · `gatherCalls` · `dayRangeOf`를 쓰는 다른 파일은 새 자리에서 가져온다
- `readDayAgents`는 `day` 대신 `fromMs`를 받게 바꾼다
- `range-records.ts`의 짝 테스트는 검증 세션이 `day.test.ts`의 범위에 걸리는 것을 옮겨 먼저 커밋한다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: long_function: `readRange`를 한 함수에 몰지 않고 지금의 작은 함수들을 그대로 옮긴다
- 예상 냄새: duplicated_code: 막음을 잇는 `followBlocks`를 복사하지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `tests_unchanged.py`가 `day.test.ts` · `works.test.ts` · `day-routes.test.ts`에 바뀐 것이 없다고 낸다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-be/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
