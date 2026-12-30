# Step 2: words-and-queries

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-161
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「화면이 부르는 경로」의 첫째 PR 줄 · 「상태 관리 규약」
- .claude/rules/frontend.md: 「주소에 담을 상태」 · 「캐시할 것과 안 할 것」 · 「긴 목록」 · 「한 화면에서 요청 여러 개」 · 「로딩 · 빈 결과 · 오류」 · 「사용자 입력 출력」 · 「레이아웃」 행. 값은 여기 베끼지 않는다. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「화면을 넘는 동작」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · .claude/design/design-system-map.md: 부품 이름 표
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-folder-outside, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-model-not-ui, dep-no-test-data, fsd-page-assembles, fsd-widget-no-router, fsd-one-component, fsd-helper-same-file. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-in-model, hook-effect-event, hook-stable-deps, state-server-in-query, state-query-key-factory, state-url-history. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md · .claude/references/react-ui.md. 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「화면의 낱말」 · 「상태」 · 「인터랙션」
- .claude/design/checkpoints/02-words.md: 벌 라
- apps/playback/server/src/contract.ts: 통째로

## 의도

- 채우는 수용 조건: AC-161. AC-40이 바꿔 볼 낱말 파일과, 뒤 step이 부를 요청도 만든다

## 작업

- `apps/playback/web/src/entities/rule/config/status-words.ts`: 상태 · 까닭 · `next` · `after` · 수 없음의 열쇠에 화면의 낱말을 잇는다. `satisfies Record<<열쇠 타입>, …>`로 빠진 열쇠를 타입 검사가 잡는다. 까닭은 짧은 문장(목록)과 수가 든 문장(상세) 둘이다. 브리프 「화면의 낱말」의 까닭 표를 그대로 쓴다. 표시의 종류(`StatusKind`)도 여기서 잇는다. 상태색은 지금 값 그대로다
- `apps/playback/web/src/shared/api/request.ts`: `requestJson(path, schema)`. 실패는 `RequestError` 하나로 던지고 종류는 셋이다: 답이 없음 · 서버가 준 오류(`ApiErrorKey`) · 답의 꼴이 다름
- `apps/playback/web/src/shared/api/`의 스키마: 응답 넷을 zod로 검사한다. 스키마가 내는 타입과 계약 타입이 두 방향으로 다 맞는지 타입 검사가 보게 한다. `satisfies z.ZodType<계약 타입>` 한 방향만 보면, 스키마의 허용 값이 계약보다 적어도 통과하고 정상 답을 거절한다. 옛 서버가 떠 있는 채 화면만 새것일 때 그리다가 죽지 않게 한다. 꼴이 다르면 화면은 서버와 화면의 판이 다르다는 까닭과 할 일을 말한다. 글자는 브리프 「전이표: 규칙 판단 화면」의 표 아래 「까닭은 셋으로 가른다」 줄에 있다. 콘솔에는 틀린 칸의 이름만 내고 받은 값은 내지 않는다
- `apps/playback/web/src/entities/rule/api/rule-queries.ts`: `ruleQueries` 하나로 내보내고 `queryOptions`를 돌려준다. `all` → `lists` → `list()` → `detail(kind, id)` → `source(call)`, 따로 `status()`. `kind`는 줄의 `kind`다. `hook-unknown`이면 `id`를 쓰지 않고 `/api/rules/hook-unknown`을 부른다. 주소에 넣는 id와 부른 번호는 `encodeURIComponent`를 거친다
- `source`는 `gcTime: 0`이다. 화면은 이것만 `useQuery`로 읽는다. `useSuspenseQuery`는 `gcTime`을 1,000ms 아래로 못 내려, 접은 뒤에도 글이 남는다. 규칙 `fail-boundary`의 예외로 지휘가 받았고 범위는 이 요청 하나다. 이 까닭을 코드 주석 한 줄로 남긴다
- `source`는 창으로 돌아온 때와 다시 이어진 때에 스스로 다시 부르지 않는다. 글은 사용자가 펼친 때만 읽는다
- `status()`에는 다시 묻는 간격을 넣지 않는다. 간격은 목록의 상태를 아는 step 5가 부르는 자리에서 준다: `status`는 목록을 처음 받는 동안에만 2초마다 다시 묻는다. 목록이 오면 마지막 답이 `reading: true`여도 멈춘다
- MSW 핸들러 `apps/playback/web/src/entities/rule/api/rule.msw.ts`는 검증 세션이 넘기기 전에 쓴다
- 테스트: AC-161. 계약의 열쇠 타입마다 `Record<열쇠, true>`로 값을 빠짐없이 적고(빠지면 타입 검사가 잡는다), 그 값이 든 답 넷을 쿼리 팩토리로 받아 보낸 것과 같은지 본다. 테스트는 `entities/rule/api/rule-queries.test.ts`다. 낱말 파일과 쿼리 팩토리는 선언이라 테스트하지 않는다(testing.md §0). 실패의 갈래는 화면의 통합 테스트가 본다: 꼴이 다른 답은 step 4의 AC-160과 step 7의 AC-158, 답이 없음은 AC-158
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 응답마다 fetch를 다시 쓰지 않는다. `shotgun_surgery`: 낱말을 두 파일에 두지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-fe/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 보기 값은 만든 값만 쓴다(R-13).
- 이 step에 적힌 것 말고 새 의존성을 넣지 않는다. 더 필요하면 멈추고 검증 세션에 알린다.
- 규칙 화면이 쓰지 않는 부품이나 변형을 만들지 않는다. 부품마다 단위 테스트나 스토리 파일을 만들지 않는다. 장부가 부품 페이지로 대신한다.
- 값이 `DESIGN.md`와 다르거나 없으면 짐작해 정하지 않고 멈춘다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 부품(`shared/ui` · `entities/rule/ui` · `widgets/app-shell`)의 모양은 사용자가 확인한 것이다. 바꿔야 하면 멈추고 검증 세션에 알린다.
- 화면의 글은 브리프의 전이표 · 「화면의 낱말」과 구현 보드에 있는 것만 쓴다. 없으면 짓지 않고 멈춘다.
- 기록의 글은 글자로만 그린다. `dangerouslySetInnerHTML` · `innerHTML`로 넣지 않는다.
- 명령 원문 · 보인 글 · 다음 행동의 글을 주소 · 저장소 · 콘솔에 남기지 않는다.
