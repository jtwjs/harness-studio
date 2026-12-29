# Step 2: web-alias-and-layer-lint

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「경계 · 의존 방향」 · 「코드 지도」의 `eslint.config.js` · `apps/playback/web/vite.config.ts` 줄
- .claude/rules/fsd.md: dep-down-only, dep-no-sibling-slice, dep-no-cycle, dep-public-api. 첫 파일을 쓰기 전에 읽는다
- .claude/references/fsd-layout.md(「레이어」 · 「경계 린트를 걸 때」). 통째로 읽는다
- .claude/rules/bundle.md: bundle-check-chunks
- eslint.config.js · package.json · tsconfig.base.json · apps/playback/web/tsconfig.json · apps/playback/web/vite.config.ts

## 의도

- 채우는 수용 조건: 없음. 깔기 작업이 남긴 것 가운데 「화면 층 폴더 린트」와 「`@/` 별칭」을 채운다. 뒤의 화면 phase가 층을 거꾸로 import 하면 린트가 막아야 한다

## 작업

- tdd: false. 까닭: 설정 파일만 바꾼다. 분기가 없다
- `@/` 별칭: `apps/playback/web/src`를 `@/`로 가리킨다. 세 곳이 같은 자리를 가리켜야 한다: `apps/playback/web/tsconfig.json`의 `paths` · `apps/playback/web/vite.config.ts`의 `resolve.alias`(Vitest도 이 설정을 읽는다) · 린트의 import 해석기
- 층 폴더 린트: `eslint.config.js`에 `apps/*/web/src/**/*.{ts,tsx}`에만 거는 블록을 더한다. 켜는 것은 넷이다
  - 위에서 아래로만 import 한다: `app → pages → widgets → features → entities → shared`(규칙 `dep-down-only`)
  - 같은 층의 다른 슬라이스를 import 하지 않는다. `shared`와 `app`은 슬라이스가 없는 층이다(규칙 `dep-no-sibling-slice`)
  - 순환 import를 막는다(규칙 `dep-no-cycle`)
  - 슬라이스 밖에서는 그 슬라이스의 `index.ts`만 import 한다(규칙 `dep-public-api`). `shared`는 세그먼트(`shared/api` · `shared/lib` · `shared/ui` · `shared/config` · `shared/test`)까지 들어가는 것을 허용한다
- 경계 린트의 기본은 막음으로 둔다. 경로를 못 찾은 import가 오류 없이 지나가지 않게 못 찾은 import도 오류로 낸다(`.claude/references/fsd-layout.md` 「경계 린트를 걸 때」)
- 규칙 파일의 「장치」 칸에 적힌 이름(`boundaries/dependencies` · `import-x/no-cycle` · `no-restricted-imports`)과 같은 규칙 이름을 쓴다. 다른 이름의 규칙으로 막으면 규칙 색인이 그 장치를 「꺼짐」으로 읽는다
- 린트 플러그인의 설정 꼴은 기억으로 쓰지 않는다. 설치한 판의 문서를 먼저 확인한다. ESLint는 flat config이고 판은 루트 `package.json`에 있다
- 새 의존성은 루트 `package.json`의 `devDependencies`에만 더한다. 실행 코드에 드는 의존성은 더하지 않는다
- 이 step에서 켜지 않는 것: 규칙 파일의 장치 칸에 있는 그 밖의 린트(`local/*` · 파일 이름 꼴 · `export default` 막기 · 접근성). 켜지 않은 것의 이름을 구현 세션이 보고에 한 줄로 적는다
- 테스트 파일(`apps/playback/web/src/app/app.test.tsx`)의 import 경로는 구현 세션이 고치지 않는다. 지금의 상대 경로 그대로 린트를 통과해야 한다
- 멈춤: 없음(`.claude/rules/frontend.md` · `.claude/rules/design.md` 「멈춤」에 걸리는 줄이 없다)
- 검증 세션이 판정 때 일부러 어긴 파일로 린트가 막는지 본다: `apps/playback/web/src/shared/lib/probe.ts`에 `import { App } from "@/app/app";`를 쓴 채 `bun run lint`가 종료 0이 아니어야 하고, 그 파일을 지운 뒤 종료 0이어야 한다. 두 종료 코드를 `summary`에 적는다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과
- `bun run build` 출력의 청크 크기가 이 step 앞과 같다(실행 코드에 드는 의존성을 더하지 않았다)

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
