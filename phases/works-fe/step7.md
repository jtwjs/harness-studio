# Step 7: branch-continues

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: R-3 · R-7 · R-12
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge · .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/day-routes.ts`의 `findOtherDeciding` · `readDayAgents` · `apps/playback/server/src/model/works.ts`의 `findParentBranches` · `findRelatedBranches`

## 의도

- 하루와 기간의 답에서 「앞날에서 이어짐」이 빠지는 것을 고친다. 지금은 같은 브랜치에서 먼저 일하고 끝난 다른 세션을 읽지 않아, 이어진 작업을 새로 시작한 작업으로 낸다

## 작업

- `findOtherDeciding`이 그날의 세션이 일한 브랜치와 같은 브랜치의 세션도 고른다. 지금은 앞 이름의 브랜치만 고른다
- 기준 브랜치와 브랜치를 모르는 행동은 뺀다. 기준 브랜치의 작업은 세션마다 다르다
- 답의 꼴은 바꾸지 않는다
- 따로 커밋한다: [작업]의 키 조작 창에 「앞뒤 막대로 옮기기 ← →」 한 줄을 더한다(`apps/playback/web/src/pages/works/ui/works-shell/works-shell.tsx`)
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: duplicated_code: 브랜치를 거르는 조건은 `works.ts`에 이미 있는 것을 쓴다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `tests_unchanged.py`가 `day.test.ts` · `works.test.ts` · `day-routes.test.ts`에 바뀐 것이 없다고 낸다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-fe/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
