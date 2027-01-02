# Step 4: filter-devices

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 「앱을 골랐을 때의 수」 · 「수용 조건」의 AC-22
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-10
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/rule-records.test.ts · apps/playback/server/src/model/hook-rows.test.ts · apps/playback/server/src/routes.test.ts

## 의도

- 채우는 수용 조건: AC-22. [장치]의 목록과 상세를 고른 앱으로 거른다

## 작업

고칠 파일: `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/model/hook-rows.ts` · `apps/playback/server/src/routes.ts`

- `blocks`는 부른 행동의 작업으로, 판정은 판정의 작업으로 거른다. 거르는 조건은 `isInScope`다. 행동이나 작업을 모르면 「공통」이다
- 막힌 뒤의 결과(`nextCounts`)와 「다시 막힘」은 거르기 전에 잇고, 이은 것을 거른다
- 어긋난 작업과 어긋난 브랜치의 분자와 분모도 거른 작업으로 센다
- 훅 기록의 줄은 작업을 정하지 못한다. 앱을 골랐으면 `ran` · `skipped` · `unseen` · `againInSession` · `blockedRate`는 `{ none: "not-by-app" }`이다
- `offListHooks`는 지금도 고른 프로젝트를 따르지 않는다. 그대로 둔다
- 이 탭은 곧 「분석」으로 바뀐다. 거른 수가 맞는 것까지만 하고 새 칸을 만들지 않는다
- 멈춤: 없음
- 예상 냄새: `feature_envy`: 작업을 찾는 일은 이미 놓인 범위(`PlacedRanges`)에서 받는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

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
