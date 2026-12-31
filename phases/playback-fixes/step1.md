# Step 1: test-cleanup

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/testing-fe.md: msw-one-handler-place, msw-function-per-case, msw-no-global-default, test-query-by-role
- .claude/rules/testing.md: test-fix-outside, test-name-layers
- 따라야 할 꼴: `apps/playback/web/src/entities/day/api/day.msw.ts`의 `dayHandlers` · `apps/playback/web/src/entities/rule/api/rule.msw.ts`의 `ruleHandlers`

## 의도

- 채우는 수용 조건: 없음. 테스트가 보는 것은 그대로 두고 규칙에 어긋난 꼴만 고친다. 새 화면의 테스트가 옛 꼴을 베끼지 않게 새 화면보다 먼저 한다
- `tdd: false`의 까닭: 테스트 파일과 가짜 응답만 고친다. 구현 코드가 바뀌지 않는다

## 작업

- 이 step은 검증 세션이 한다. 구현 세션에 넘기지 않는다. 테스트 파일은 구현 세션이 고칠 수 없다
- 줄 번호는 커밋 327af4a의 것이다. 대상은 `apps/playback/web/src/app/app.test.tsx`다
- 가짜 응답 옮기기: `http.get`을 바로 쓴 열 곳(343 · 401 · 552 · 1475 · 1894 · 1899 · 2049 · 2343 · 2983 · 3094)을 핸들러 파일로 옮긴다. 상황마다 함수 하나다. `/api/status`는 `rule.msw.ts`, 나머지는 `day.msw.ts`에 둔다. 테스트에는 `msw/http`의 `http` import가 남지 않는다. 세는 일은 함수가 받는 콜백으로 한다
- `server.events` 듣기 셋(465 · 629 · 3051): 테스트가 끝나면 걷는다. `apps/playback/web/src/shared/test/setup.ts`의 `afterEach`에 `server.events.removeAllListeners()`를 둔다
- `apps/playback/server/src/sources/session-index.test.ts:228`: `new Date()`와 `Date.now() + 5000`을 고정한 때로 바꾼다. 그 때는 앞에서 쓴 파일의 고친 때와 달라야 한다
- 찾기 셋(1670 · 1982 · 2266): `document.getElementById` 대신 `getByRole`로 찾는다. `aria-activedescendant`가 가리키는 id를 단언하는 줄은 그대로 둔다. 화면 낭독기가 읽는 값이다
- 이름 둘(1934 · 2753): 조건을 `describe`로 나누고 `test`에는 결과만 남긴다
- 첫 테스트의 시간 초과: 파일의 첫 테스트가 앱의 모듈을 처음 불러오는 시간까지 써서, 컴퓨터가 바쁘면 5초를 넘는다(커밋 327af4a에서 세 번 가운데 두 번 실패). `beforeAll`에서 앱을 한 번 불러오고 거기에만 넉넉한 시간을 준다. 테스트의 시간 한도는 늘리지 않는다
- 함정 규칙 한 줄: `.claude/rules/non-obvious-patterns.md`의 「시드」 절 끝에 하네스 1.27.0 틀의 `shell-var-hangul` 줄을 글자 그대로 더한다. 따로 커밋한다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: 없음: 테스트와 가짜 응답만 옮긴다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `grep -nE "http\.(get|post)\(" apps/playback/web/src/app/app.test.tsx`가 0줄이다
- 테스트의 수가 앞보다 적지 않다(이름을 나누며 하나 는다)

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/playback-fixes/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋되는 파일과 커밋 메시지에 넣지 않는다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
