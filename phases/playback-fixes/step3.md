# Step 3: source-boundary

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-148, AC-158, AC-159 · 「결정」의 「펼친 장면의 글」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「펼친 장면의 글을 부르는 훅」 줄 · 「공통 관심사」의 개인정보 줄
- .claude/rules/react-components.md: fail-boundary, fail-boundary-places, react-one-folder, react-folder-index
- .claude/rules/hooks.md: state-query-key-factory
- .claude/rules/system-docs.md: sysdoc-as-is, sysdoc-basis-two
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 따라야 할 꼴: `apps/playback/web/src/pages/timeline/ui/session-places/session-places.tsx` · `apps/playback/web/src/pages/timeline/ui/stage-evidence/stage-evidence.tsx` · `apps/playback/web/src/shared/ui/async-boundary/async-boundary.tsx`
- 옛 동작을 보는 테스트: `apps/playback/web/src/app/app.test.tsx`의 「막히지 않은 행동인 경우」와 「막힌 행동의 원문을 받지 못한 경우」. 검증 세션이 먼저 고쳐 커밋한다

## 의도

- 채우는 수용 조건: AC-148 · AC-158 · AC-159 가운데 타임라인의 상세 칸에서 보이는 만큼이다. [장치]의 장면은 [장치] PR이 채운다. 원문도 다른 데이터와 같은 법으로 읽어, 다음 화면이 예외를 베끼지 않게 한다

## 작업

- `apps/playback/web/src/entities/day/api/day-queries.ts`의 `actionSource`와 `apps/playback/web/src/entities/rule/api/rule-queries.ts`의 `source`: `gcTime: 0`과 그 위의 주석을 지운다. `refetchOnWindowFocus: false`는 남긴다. 창으로 돌아와도 원문을 다시 부르지 않는 것(AC-159)을 이것이 지킨다
- `apps/playback/web/src/pages/timeline/ui/received-source/`를 `ui/source-boundary/`로 바꾼다. `SourceBoundary`는 `AsyncBoundary`에 받는 중(`Skeleton` 폭 200)과 실패(`RetryNote`, 제목 「원문을 받지 못했다」, 까닭은 `failureReason`)를 넣은 것이다. 옛 폴더와 그 안의 주석은 남기지 않는다
- `ui/action-work/action-work.tsx`와 `ui/block-chain/block-chain.tsx`의 `BlockedBody`: `SourceBoundary` 안의 부품이 `useSuspenseQuery`로 읽는다
- `block-chain.tsx`의 `EndBody`: `enabled: false`로 앞 막힘의 답을 엿보던 것을 `useSuspenseQuery(ruleQueries.source(blockedCall))`로 바꾼다. 열쇠가 같아 요청은 하나다. 자기 `AsyncBoundary`를 갖고, 받는 중은 `Skeleton` 폭 200, 실패는 `actionTitle(action)` 한 줄이다. 실패의 까닭과 「다시 시도」는 앞 막힘의 자리에만 둔다
- 앞 막힘에서 「다시 시도」로 원문을 받으면 `EndBody`도 다음 행동의 글로 바뀌어야 한다. 경계가 둘이라 앞 경계만 되돌리면 뒤 경계는 실패로 남는다. 다시 시도한 횟수를 `BlockChain`의 상태로 두고 `EndBody` 경계의 `key`로 넘기는 것이 한 방법이다
- 다시 부르다 실패했는데 앞에 받은 글이 있으면 그 글을 그대로 보인다
- 서버의 `Cache-Control: no-store`와 색인은 건드리지 않는다
- `docs/system/timeline.md` 127줄을 이 글자로 바꾼다: 「- 행동의 원문을 하루의 답에 싣지 않는다. 비밀값이 섞일 수 있어, 상세를 연 때만 세션 기록에서 읽고 서버와 디스크에 남기지 않는다. 화면은 다른 데이터처럼 브라우저 메모리에 잠시 갖고 있는다 (사용자가 정함)」
- `.claude/design/brief.md` 224줄의 「담아 두지 않는다.」를 「서버와 디스크에 담아 두지 않는다. 화면은 다른 데이터처럼 메모리에 잠시 갖고 있는다.」로 바꾼다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: inconsistent_failures: 받는 중과 실패를 부품마다 `isPending` · `error`로 나누지 않고 경계 하나가 맡는다
- 예상 냄새: leftover_code: `ReceivedSource`와 `UseQueryResult`를 넘기던 꼴을 남기지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `grep -rnE "gcTime|received-source|ReceivedSource" apps/playback/web/src/`가 0줄이다
- `grep -rn "enabled: false" apps/playback/web/src/pages/timeline/ui apps/playback/web/src/entities`가 0줄이다. `pages/timeline/model/`의 다섯 줄은 원문이 아닌 답을 읽는 자리라 남는다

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
