# Step 3: web-render-helper

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상태 관리 규약」의 첫 줄 · 「코드 지도」의 `apps/playback/web/src/shared/api/` 줄
- .claude/rules/frontend.md: 「테스트와 확인」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: state-server-in-query, state-query-key-factory. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-down-only, dep-public-api, dep-named-exports, fsd-shared-no-domain, fsd-kebab-case
- .claude/rules/react-components.md: react-arrow, react-one-folder, react-folder-index
- .claude/rules/testing-fe.md: test-render-helper, test-fresh-client
- .claude/references/testing-fe-setup.md(「렌더 헬퍼」). 통째로 읽는다
- .claude/references/fsd-layout.md(「`app/`과 라우터」 · 「`shared/`와 세그먼트」). 통째로 읽는다
- .claude/rules/bundle.md: bundle-check-chunks
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/app/app.tsx · apps/playback/web/src/app/main.tsx · apps/playback/web/src/app/app.test.tsx

## 의도

- 채우는 수용 조건: 없음. 깔기 작업이 남긴 것 가운데 「테스트 렌더 헬퍼」를 채운다. 뒤의 화면 phase의 테스트가 모두 같은 프로바이더 안에서 돌아야 한다

## 작업

- 검증 세션이 넘기기 전에 커밋하는 것(구현 세션은 고치지 않는다. 경로가 테스트 파일 패턴에 걸린다)
  - `apps/playback/web/src/shared/test/render.tsx`: 테스트용 렌더 헬퍼. 부를 때마다 `createQueryClient({ retry: false })`로 새 클라이언트를 만들어 감싼다
  - `apps/playback/web/src/app/app.test.tsx`: 헬퍼로 렌더하게 고친다
- 구현 세션이 만드는 것
  - `apps/playback/web/src/shared/api/query-client.ts`: `createQueryClient(options?: { retry?: boolean }): QueryClient`. `retry`를 안 주면 라이브러리의 기본값을 쓴다
  - `apps/playback/web/src/shared/api/index.ts`: `createQueryClient`를 이름으로 다시 내보낸다
  - `apps/playback/web/src/app/providers/app-providers.tsx`: `AppProviders({ children })`. 앱이 사는 동안 클라이언트 하나를 쓴다. 렌더마다 새로 만들지 않는다
  - `apps/playback/web/src/app/main.tsx`: `App`을 `AppProviders`로 감싼다
- 서버 상태 도구는 `.claude/rules/hooks.md` 「서버 상태 쓰기와 무효화」가 정한 것을 쓴다. 판은 설치할 때의 최신 안정판이고, 쓰는 법은 그 판의 문서로 확인한다
- 라우터 · MSW · 요청 함수는 이 step에서 만들지 않는다. 화면 phase에서 만든다
- 멈춤: 없음(`.claude/rules/frontend.md` · `.claude/rules/design.md` 「멈춤」에 걸리는 줄이 없다)
- 예상 냄새: `speculative_generality`: `createQueryClient`의 옵션은 `retry` 하나만 둔다. 쓰는 곳이 없는 옵션을 미리 열지 않는다
- 예상 냄새: `global_data`: 클라이언트를 모듈 최상위 변수로 내보내지 않는다. 함수가 만들어 돌려준다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과
- `bun run build` 출력의 청크 크기를 이 step 앞과 견줘 `summary`에 적는다(실행 코드에 드는 의존성을 더했다). 경고가 새로 뜨면 한도를 올리지 않는다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-base/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
