# Step 2: split-screens

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/bundle.md: bundle-lazy-heavy, bundle-check-chunks, bundle-keep-limit
- .claude/rules/fsd.md: fsd-thin-route, fsd-generated-routes
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/web/vite.config.ts` · `apps/playback/web/package.json` · `apps/playback/web/src/routes/__root.tsx`

## 의도

- 채우는 수용 조건: AC-184의 주소를 지킨다. 화면이 늘 때 첫 화면이 받는 묶음이 같이 커지지 않게 한다. 지금은 703kB 하나이고 500kB 경고가 뜬다

## 작업

- `vite.config.ts`의 `tanstackRouter`에 `autoCodeSplitting: true`를 켠다
- `apps/playback/web/package.json`에 `"sideEffects": ["**/*.css", "./src/app/main.tsx"]`를 넣는다. 이것이 없으면 라우트가 `parseTimelineSearch`를 가져올 때 화면까지 첫 묶음에 들어간다(재 봤다)
- `apps/playback/web/src/routes/__root.tsx`: `notFoundComponent`가 `TimelinePage`를 그리지 않고 `<Navigate to="/" replace />`를 그린다. 결과는 지금과 같다: 모르는 주소는 가장 늦게까지 일한 프로젝트로 간다
- 경고의 한도를 올리지 않는다. 라우트 파일에서 컴포넌트를 내보내지 않는다. 내보내면 나뉘지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: 없음: 설정과 한 줄 바꾸기다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `verify.build` 통과: `bun run build`. 출력에 「larger than 500 kB」가 없고, 타임라인 화면이 따로 된 JS 파일로 나온다

- TDD 아님: 설정을 바꾸는 일이라 빌드 출력이 판정한다. 모르는 주소가 첫 화면으로 가는 것은 `app.test.tsx`가 이미 지킨다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-frame/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
