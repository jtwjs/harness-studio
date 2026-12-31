# Step 6: midnight-links

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/react-components.md: calc-rules-in-model · .claude/rules/typescript.md
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- docs/system/works.md 「5. 불변량」의 링크의 날 줄

## 의도

- 자정을 넘긴 작업의 상세에서 타임라인으로 가면 「주소의 작업을 기록에서 찾지 못했다」고 나오는 것을 고친다. 새 세션 리뷰가 찾은 작은 것 셋도 같이 고친다

## 작업

- 서버: `contract.ts`의 `PeriodWork`에 `calledDays: string[]`를 더한다. 고른 기간 안에서 그 작업의 행동을 부른 날이고, `YYYY-MM-DD`이며 서버가 도는 컴퓨터의 시간대다. 겹치지 않고 이른 날부터다. 결과가 온 날은 넣지 않는다. `model/period-works.ts`가 채운다. 날을 셈하는 함수는 이미 있는 것을 쓴다
- 화면의 검사(`shared/api/schemas.ts`)에 같은 칸을 더한다
- 「타임라인에서 보기」의 날은 `calledDays`의 마지막 날이다. 끝난 때로 셈하던 `lastWorkedDay`는 쓰는 곳이 없어지면 지운다
- 규칙 판정의 줄의 링크는 판정한 날이 `calledDays`에 없으면 `work`를 싣지 않는다. `day`와 `at`은 그대로다. 막힌 줄의 링크는 그대로다. 가르는 셈은 `pages/works/model/`에 둔다
- `pages/works/model/detail-lines.ts`: 이름을 모르는 훅 둘이 한 행동을 막아도 줄의 키가 겹치지 않게 한다
- 좁은 줄의 높이 32를 한 곳에 둔다. 지금 `row-plot.tsx`의 `NARROW_ROW_Y`와 `group-table.tsx`의 `ROW_Y`에 따로 있다
- `contract.ts`의 `recordedFrom` 설명에 범위를 적는다: `blocks`는 모든 프로젝트의 기록에서, `violations`는 이 프로젝트의 판정에서 찾는다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: 없음

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-join/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
