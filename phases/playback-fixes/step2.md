# Step 2: words-to-model

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/react-components.md: calc-rules-in-model
- .claude/rules/fsd.md: dep-model-not-ui, fsd-shared-no-domain, fsd-kebab-case
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/frontend.md: 「언어」
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 따라야 할 꼴: `apps/playback/web/src/pages/timeline/model/index-words.ts` · `apps/playback/web/src/shared/lib/fold-lines.ts`

## 의도

- 채우는 수용 조건: 없음. 화면의 글자는 바뀌지 않는다. 다음 화면이 같은 셈을 다시 쓰지 않게 한곳에 모은다

## 작업

- 만들 파일 `apps/playback/web/src/shared/lib/format-count.ts`: `export const formatCount = (count: number): string`. 1204를 「1,204」로 바꾼다. 테스트(`format-count.test.ts`)는 검증 세션이 먼저 커밋한다
- 같은 셈을 쓰는 네 곳이 `formatCount`를 쓰게 하고 옛 것을 지운다: `apps/playback/web/src/pages/timeline/ui/stage-lanes/stage-lanes.tsx:132` · `ui/session-places/session-places.tsx:12` · `model/index-words.ts:11` · `model/source-words.ts:9`(「자」를 붙이는 `letterCount`는 남긴다)
- 만들 파일 `apps/playback/web/src/pages/timeline/model/span-words.ts`: `clockRange(span: TimeSpan): string`과 `momentRange(span: TimeSpan): string`. `ui/work-picker/work-picker.tsx:14, 17`에서 옮긴다. 화면은 받은 글을 그린다
- `apps/playback/web/src/entities/rule/config/status-words.ts:44`의 `NO_COUNT_WORDS`와 이제 안 쓰는 `NoCountKey` import를 지운다. 같은 표가 `apps/playback/web/src/entities/day/config/day-words.ts:22`에 있고, 지우는 쪽은 쓰는 곳이 없다. `day-words.ts`의 표는 그대로 둔다. 까닭: 장부 「언어」가 상태의 낱말을 코드 파일 하나에 모으라고 정했다. 도메인 문구라 `shared`로 올리지 않는다(`fsd-shared-no-domain`). `STATUS_WORDS`와 `NEXT_WORDS`에 있는 「기록 없음」은 다른 열쇠의 낱말이라 그대로 둔다
- 화면에 보이는 글자를 바꾸지 않는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음
- 예상 냄새: duplicated_code: 같은 셈의 옛 함수를 남기지 않는다
- 예상 냄새: speculative_generality: 자릿수 · 단위를 고르는 인자를 더하지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `grep -rn "toLocaleString" apps/playback/web/src/ --include="*.ts" --include="*.tsx" --exclude="*.test.*"`가 `shared/lib/format-count.ts` 한 줄이다
- `grep -rn "수신 실패" apps/playback/web/src/ --include="*.ts" --exclude="*.test.*"`가 `entities/day/config/day-words.ts` 한 줄이다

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
