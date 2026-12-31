# Step 4: period-route

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상세 설계」의 `periods` 줄
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-191
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge · .claude/rules/secrets.md: secret-no-log
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- `apps/playback/server/src/day-routes.ts`의 `readDay` · `apps/playback/server/src/routes.ts`의 `answerDay`와 스펙 phase가 넣은 껍데기

## 의도

- 채우는 수용 조건: AC-191(같은 하루의 행동 수가 하루의 답과 기간 1일의 답에서 같다)

## 작업

- `createDayReader`에 `readPeriod(logs, key, days, lastDay)`를 더한다. 읽을 파일은 기간의 첫날부터 고친 것이고 `readDay`와 같은 법으로 고른다. 전체 색인이 끝나기를 기다리지 않는다
- `readDay`와 `readPeriod`가 같이 쓰는 앞부분(프로젝트 찾기 · 이름 · 기준 브랜치 · 판정)을 한 함수로 뺀다
- `routes.ts`의 껍데기를 동작으로 바꾼다. 서버 로그에는 경로의 꼴만 남긴다
- 날마다 따로 읽어 더하지 않는다. 한 번 읽어 한 번 센다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: duplicated_code: `readDay`를 베끼지 않는다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-be/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
