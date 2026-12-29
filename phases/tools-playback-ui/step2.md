# Step 2: tokens

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「코드 지도」의 `apps/playback/web/src/app/styles/index.css` 줄
- .claude/rules/bundle.md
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
- apps/playback/web/vite.config.ts · apps/playback/web/package.json · package.json · apps/playback/web/src/app/main.tsx

## 의도

- 채우는 수용 조건: 없음. 뒤의 부품이 모두 이름으로만 값을 부르게 하는 바탕이다. 값이 화면에 맞게 나오는지는 부품 페이지에서 사람이 본다

## 작업

- `apps/playback/web/package.json`에 넣는다: tailwindcss 4.3.5 · @tailwindcss/vite 4.3.5 · class-variance-authority 0.7.1 · clsx 2.1.1 · tailwind-merge 3.7.3 · radix-ui 1.10.1 · lucide-react 1.96.0 · @fontsource-variable/geist 6.0.1 · @fontsource-variable/geist-mono 6.0.1 · pretendard 1.3.9. 맨 위 `package.json`의 개발 의존성에 prettier-plugin-tailwindcss 0.8.1을 넣는다
- `apps/playback/web/vite.config.ts`에 `@tailwindcss/vite` 플러그인을 더한다. 테스트 설정은 바꾸지 않는다
- prettier 설정 파일을 맨 위에 만들고 `prettier-plugin-tailwindcss`를 건다. `tailwindStylesheet`는 아래 CSS를 가리킨다. 넣은 뒤 `bun run format:check`가 이미 있는 파일을 바꾸라고 하면 멈추고 알린다
- `apps/playback/web/src/app/styles/index.css`를 만든다: `@import "tailwindcss"` · 글꼴 셋의 CSS · 색의 CSS 변수 · `@theme inline`
  - 색: `DESIGN.md` 「색」 · 「상태」의 이름을 그대로 쓴다. 밝은 판은 `:root`, 어두운 판은 `[data-theme="dark"]`에 둔다. 「종류」의 색은 규칙 화면이 쓰지 않아 넣지 않는다
  - `state-running` · `state-neutral` · `state-none`은 같은 값을 다시 적지 않고 다른 색의 변수를 가리킨다
  - `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))`
  - 글자: `DESIGN.md` 「글자」의 일곱 이름을 `--text-<이름>`과 짝 줄 높이 · 굵기로 둔다. 화면 글꼴은 Geist 다음 Pretendard, 값 글꼴은 Geist Mono 다음 Pretendard다
  - tailwind의 기본 색 · 글자 크기 · 모서리 · 그림자를 끈다(`--color-*: initial` 꼴). 정한 이름만 클래스가 된다. 간격은 기본 단계(4px)를 쓴다
  - 모서리: 단추 6px · 표와 창 8px · 표시 2px · 뼈대 막대 3px · 키 표시 4px
  - 초점 테두리 · 움직임 두 길이 · `prefers-reduced-motion`이면 움직임을 모두 끔
- Pretendard는 쪼갠 글꼴(dynamic subset)의 CSS를 쓴다. 한글 글꼴 하나를 통째로 받지 않게 한다. 바깥 주소에서 글꼴을 받지 않는다
- `apps/playback/web/src/app/main.tsx`에서 이 CSS를 불러온다
- 커밋 메시지에 `build` 출력의 JS · CSS 크기를 넣기 전과 뒤로 적는다(bundle-check-chunks)
- 테스트를 먼저 쓰지 않는 까닭: 분기 없는 선언이다
- 예상 냄새: `magic_number`: 색과 크기를 CSS 변수 한 곳에만 적는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과
- `grep -rnE 'https?://[^ ]*\.(woff2?|css)' apps/playback/web/src` 출력 0줄
- `ls apps/playback/web/dist/assets`에 세 글꼴의 파일이 있다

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
