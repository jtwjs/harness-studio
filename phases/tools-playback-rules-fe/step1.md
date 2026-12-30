# Step 1: fe-foundation

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「경계 · 의존 방향」 · 「코드 지도」의 `shared/api` 줄
- .claude/rules/frontend.md: 「주소에 담을 상태」 · 「캐시할 것과 안 할 것」 · 「긴 목록」 · 「한 화면에서 요청 여러 개」 · 「로딩 · 빈 결과 · 오류」 · 「사용자 입력 출력」 · 「레이아웃」 행. 값은 여기 베끼지 않는다. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「화면을 넘는 동작」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · .claude/design/design-system-map.md: 부품 이름 표
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-folder-outside, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-model-not-ui, dep-no-test-data, fsd-page-assembles, fsd-widget-no-router, fsd-one-component, fsd-helper-same-file. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-in-model, hook-effect-event, hook-stable-deps, state-server-in-query, state-query-key-factory, state-url-history. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md · .claude/references/react-ui.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/bundle.md: bundle-check-chunks
- .claude/references/fsd-layout.md. 통째로 읽는다
- eslint.config.js · apps/playback/web/vite.config.ts · apps/playback/web/package.json · apps/playback/server/package.json · packages/core/src/start-server.ts

## 의도

- 채우는 수용 조건: 없음. 뒤 step이 모두 기대는 의존성 · 경계 린트 · 개발 서버의 길을 먼저 굳힌다

## 작업

- 의존성: `@tanstack/react-router` 1.172.1 · `zod` 4.6.7 · `@suspensive/react` 3.21.4, 개발용 `@tanstack/router-plugin` 1.170.3. 테스트용 `msw` 3.0.13 · `@testing-library/user-event` 14.6.15는 검증 세션이 넘기기 전에 넣는다
- 서버 `package.json`에 `exports`로 `./contract`만 연다. 화면은 `workspace:*`로 받고, `apps/playback/web/src/shared/api/contract.ts`가 타입만 다시 내보낸다(`export type`). 다른 곳은 서버 패키지를 import 하지 않는다
- 린트: `src/routes`를 `app` 위의 층으로 더한다. `app`은 `routes`를 바로 import 하지 않고 생성물 `src/routeTree.gen.ts`만 import 한다. 그 길 하나를 린트가 허락하게 한다(step 4가 쓴다). 서버 패키지는 `shared/api`에서 타입으로만 받게 막는다. 블록을 더할 때 앞 블록의 `no-restricted-imports` 패턴을 다시 넣는다. 일부러 어긴 코드 셋(화면에서 서버 import · `shared/api`에서 값 import · `pages`에서 `routes` import)으로 막히는지 보고 지운다. 결과를 끝 메시지에 적는다
- `vite.config.ts`: 라우터 플러그인을 `react()` 앞에 둔다. `/api`를 `http://127.0.0.1:4310`으로 넘긴다. 값을 글자로만 줘야 Host가 서버의 주소로 바뀌고 서버의 출처 검사를 지난다
- `apps/playback/web/src/routes/__root.tsx`를 가장 작게 만든다: 옵션 없는 `createRootRoute()`를 `Route`로 내보낸다. 뿌리 파일이 없으면 라우터 플러그인이 라우트 나무를 못 만든다. 화면을 잇는 것은 step 4가 한다. 이 step에서 `app.tsx`는 바꾸지 않아 첫 화면이 그대로다
- `src/routeTree.gen.ts`는 생성물이다. prettier와 린트에서 빼고, 커밋한다. 이 step의 `build`가 만든 것을 그대로 커밋하고, 라우트 파일을 더하는 step 4에서 다시 만들어 커밋한다
- `shared/api`의 QueryClient: 재시도를 끈다. 서버가 같은 컴퓨터에 있고 화면마다 재시도 단추가 있다
- 창으로 돌아온 때를 `focusManager.setEventListener`로 받는다. 기본값은 탭이 가려졌다 보일 때(`visibilitychange`)만 본다. 창 둘을 나란히 두고 오가는 때도 알게 `focus`를 더한다. 다시 받는 동안 보이던 목록을 지우거나 펼친 장면을 접지 않고, 보던 자리(스크롤)도 그대로 둔다. 목록과 펼친 장면이 남는 것은 step 7의 테스트(AC-159)가 보고, 스크롤은 붙임 phase가 브라우저에서 본다
- 테스트 준비(검증 세션이 넘기기 전에 커밋): `apps/playback/web/src/shared/msw/server.ts`와, `apps/playback/web/src/shared/test/setup.ts`의 `listen` · `resetHandlers` · `close`, `vite.config.ts`의 `setupFiles`. 렌더 헬퍼에 라우터를 더하는 것은 라우터가 들어온 뒤 step 4의 테스트 커밋에서 한다
- 테스트를 먼저 쓰지 않는 까닭: 설정과 의존성만 바꾼다. 흐름은 뒤 step의 통합 테스트가 본다
- 멈춤: 없음
- 예상 냄새: 없음: 설정만 바꾼다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과
- `build` 출력의 청크 크기를 전후로 적는다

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
