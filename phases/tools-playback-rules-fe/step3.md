# Step 3: rule-model

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-51 · AC-71 · AC-135
- .claude/rules/frontend.md: 「주소에 담을 상태」 · 「캐시할 것과 안 할 것」 · 「긴 목록」 · 「한 화면에서 요청 여러 개」 · 「로딩 · 빈 결과 · 오류」 · 「사용자 입력 출력」 · 「레이아웃」 행. 값은 여기 베끼지 않는다. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「화면을 넘는 동작」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · .claude/design/design-system-map.md: 부품 이름 표
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-folder-outside, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-model-not-ui, dep-no-test-data, fsd-page-assembles, fsd-widget-no-router, fsd-one-component, fsd-helper-same-file. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-in-model, hook-effect-event, hook-stable-deps, state-server-in-query, state-query-key-factory, state-url-history. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md · .claude/references/react-ui.md. 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「전이표: 규칙 판단 화면」의 정상 행과 표 아래 줄
- apps/playback/web/src/shared/lib/trend-bars.ts · apps/playback/web/src/entities/rule/index.ts

## 의도

- 채우는 수용 조건: AC-51 · AC-71 · AC-135의 계산 쪽. 화면은 다음 step들이 본다

## 작업

- `apps/playback/web/src/entities/rule/model/`의 순수 함수. 저마다 짝 테스트가 있다(`tdd-guard`)
  - `group-rows.ts`: `groupRows(rows)` → `{ groups: { status, rows, folded }[], unknownHook }`. 상태마다 묶는다. 묶음의 차례는 서버가 준 차례이고 안에서는 차단이 많은 차례다. 어김이 없는 문서 규칙은 접을 수로 따로 낸다. 어긴 문서 규칙은 줄로 남는다. 「훅 미상」은 묶음 밖 맨 아래다
  - `sort-rows.ts`: `sortRows(rows, { column, direction })`. 열은 `status` · `name` · `kind` · `blocked` · `blockedRate` · `againInSession` · `sessions`이고, 방향은 `ascending` · `descending`이다. 「실행 · 차단율」 열은 차단율로 놓는다. 상태의 차례는 서버가 준 차례다. 값이 같으면 받은 차례를 지킨다. 값이 없는 줄은 방향과 상관없이 뒤에, 「훅 미상」은 맨 뒤에 둔다
  - `format-ratio.ts`: `formatViolationRate` · `formatBlockedRate`. 받는 것은 `part`와 `whole`이다. 위반율은 정수 %, 차단율은 소수 한 자리다. `whole`이 0이면 `null`을 내고 화면은 칸을 비운다
  - `trend-days.ts`: `trendDays(daily)`. `daily`를 서른 칸으로 편다. 서버는 오늘까지의 날을 빠짐없이 주니 앞을 채우기만 한다. 기록의 첫 줄보다 앞의 날은 `null`, 막음이 없는 날은 0이다
  - `group-scenes.ts`: `groupScenes(scenes)` → `{ session, scenes }[]`. 장면을 세션으로 묶는다. 세션은 새것부터, 한 세션 안은 옛것부터다. 막힌 뒤 또 막히기까지가 위에서 아래로 이어진다. 서버가 장면을 새것부터 주므로 `at`의 글자를 견주지 않는다. 세션을 모르는 장면은 맨 아래 한 묶음이다
  - `scene-key.ts`: `sceneKey(scene)`. 장면 하나를 가리키는 값. 부른 번호가 있으면 부른 번호와 규칙 값, 없으면 시각과 규칙 값이다. 기록의 글은 넣지 않는다
- `apps/playback/web/src/shared/api/query-client.ts`: `networkMode: "always"`를 기본값에 더한다. 서버가 같은 컴퓨터에 있어 네트워크가 끊겨도 답한다. 이 값이면 다시 이어진 때에 스스로 부르지 않으니, `source`의 `refetchOnReconnect: false`는 뺀다
- 테스트: AC-51(차단의 차례 · 「훅 미상」이 맨 아래) · AC-71(열흘 전보다 앞은 없음, 닷새 전은 0) · AC-135(6과 44는 12%, 어김이 없는 것은 접을 수에 든다)
- 멈춤: 없음
- 예상 냄새: `primitive_obsession`: 「값 없음」을 0이나 빈 글자로 바꾸지 않는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다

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
