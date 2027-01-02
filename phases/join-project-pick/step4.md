# Step 4: open-e2e

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-14
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「테스트 전략」의 둘째 PR · 「결정」의 첫 E2E
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/bundle.md: bundle-check-chunks · .claude/rules/testing.md: test-extension-split, test-fix-outside. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/main.ts · apps/playback/server/src/config.ts · apps/playback/server/fixtures/records.ts(`writeRecords`) · apps/playback/web/vite.config.ts · package.json 셋 · eslint.config.js

## 의도

- 채우는 수용 조건: AC-14. 누르기부터 파일 쓰기까지 실제 서버로 한 번에 본다
- `tdd: false`인 까닭: E2E는 `verify.test`에 들지 않아 판정 스크립트가 못 본다. 검증 세션이 `e2e/specs/project-pick.spec.ts`와 POM을 먼저 커밋하고, 켜지기 전의 실패와 뒤의 통과를 직접 돌려 `summary`에 적는다

## 작업

- 서버의 포트를 `PLAYBACK_PORT`로, 화면의 포트를 `PLAYBACK_WEB_PORT`로 바꿀 수 있게 한다. 없으면 지금의 4310과 5310이다. 화면의 프록시는 `PLAYBACK_PORT`를 따른다. 1~65535의 정수가 아니면 켜지 않고 이름을 말한다
- `@playwright/test`를 `apps/playback/web`의 개발 의존성에 더한다. 쓰는 법은 Context7의 `/microsoft/playwright`에서 본다
- `apps/playback/web/playwright.config.ts`: `testDir`는 `e2e/specs`, `*.spec.ts`만, 크로미움 하나, 일꾼 하나다. `webServer` 둘(서버 4360 · 화면 5360)을 띄우고 `reuseExistingServer`는 `false`다. 다른 작업 폴더의 서버에 붙지 않게 하려는 것이다
- 서버를 켜기 전에 `apps/playback/server/fixtures/write-e2e-records.ts`가 지어낸 프로젝트 셋의 기록을 쓴다. 본 클론은 `.git` 폴더가 있는 지어낸 폴더다. `HOME`과 `PLAYBACK_*`를 모두 지어낸 자리로 준다. 사용자의 기록을 읽지 않게 하려는 것이다
- 지어낸 프로젝트 셋은 스펙이 읽는 이름과 날로 쓴다: `sample-shop`(오늘) · `sample-notes`(어제) · `sample-old`(30일 앞). 날은 켤 때의 시각에서 센다. `sample-shop`의 오늘에는 타임라인에 보일 행동이 하나 넘게 있다
- 지어낸 레포는 `apps/playback/web/e2e/.records/`에 둔다. 임시 폴더에서 시작한 세션은 시험으로 빠져 프로젝트가 되지 않는다. 자료 폴더는 임시 폴더에 새로 만든다. 레포 안이면 색인을 저장하지 못한다
- `.gitignore`에 `e2e/.records/` · `playwright-report/` · `test-results/`를 더한다. `bun run format:check`와 린트도 그 폴더를 보지 않게 한다
- Vitest가 `*.spec.ts`를 집지 않게 `test.include`를 `src/**/*.test.{ts,tsx}`로 둔다. `tsconfig.json`의 `include`에 `e2e`와 `playwright.config.ts`를 더한다
- `package.json`에 `e2e` 명령을 더한다. 맨 위에도 같은 이름으로 둔다
- 멈춤: 없음
- 예상 냄새: `duplicated_source_of_truth`: 포트의 기본값을 한 앱 안에서 두 번 적지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과(`verify.typecheck`)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- `bun run e2e` 통과. 검증 세션이 돌린다
- `bun run build` 통과(`verify.build`). 청크 크기가 앞과 같다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
