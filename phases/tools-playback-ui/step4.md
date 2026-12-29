# Step 4: theme

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」 · 「수용 조건」의 AC-55
- .claude/rules/frontend.md: 「화면 구조」 · 「로그인과 보안」의 「사용자 입력 출력」. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「정본과 범위」 · 「화면을 넘는 동작」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md: 통째로 읽는다. 값의 정본이다
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, react-named-handler, react-arrow, react-callbacks-last, react-one-folder, react-folder-index, react-folder-outside, react-a11y, style-tokens, style-cn, style-no-outer-margin, style-variants, style-no-apply. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, fsd-shared-no-domain, fsd-kebab-case, fsd-one-component, fsd-helper-same-file. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-in-model, hook-effect-event, hook-stable-deps. 훅을 쓸 때 읽는다
- .claude/rules/typescript.md: contract-any-reason, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/references/react-ui.md. 통째로 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/app/app.tsx · apps/playback/web/src/app/providers/app-providers.tsx · apps/playback/web/src/app/app.test.tsx · apps/playback/web/src/shared/test/render.tsx

## 의도

- 채우는 수용 조건: AC-55

## 작업

- `apps/playback/web/src/shared/model/theme/`: 판은 `"light" | "dark"`다. `useTheme(): { theme, toggleTheme }`를 `index.ts`로 내보낸다. 값은 모듈 저장소 하나에 두고 `useSyncExternalStore`로 읽는다. 훅을 두 곳에서 불러도 같은 값이다
  - 처음 값은 시스템의 설정(`prefers-color-scheme`)이다. 사용자가 바꾼 적이 없으면 시스템 설정이 바뀔 때 따라간다
  - 바꾸면 고른 판을 `localStorage`에 적고 다음에 열 때 그 판으로 연다. 못 읽거나 모르는 값이면 시스템 설정을 쓴다
- `apps/playback/web/src/app/providers/app-providers.tsx`가 `<html>`의 `data-theme`를 판에 맞춘다. 첫 그림 전에 맞춰 밝은 판이 번쩍이지 않게 한다
- 바꾸는 단추는 껍데기 step이 단다
- 예상 냄새: `global_data`: 저장소를 밖에 내보내지 않고 훅만 내보낸다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-ui/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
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
