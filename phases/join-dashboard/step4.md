# Step 4: count-works-alike

## 읽어야 할 파일

- CLAUDE.md
- docs/plans/dashboard-2027-01-02/PRD.md: 「상황별 동작」의 카드의 작업 · 마지막 작업, 「수용 조건」의 AC-40, AC-48, AC-51, AC-52, AC-53
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- .claude/rules/react-components.md: calc-rules-in-model, style-tokens, style-cn. 화면을 고치기 전에 읽는다
- .claude/rules/system-docs.md: docs/system을 고치기 전에 읽는다
- apps/playback/server/src/dashboard-source.ts · model/dashboard-actions.ts · model/works.ts · model/range-records.ts(`orderFiles` · `ownCalls` · `gatherCalls`) · day-routes.ts(`agentsOf` · `titlesOf`) · sources/session-index-store.ts

## 의도

- 채우는 수용 조건: AC-40 · AC-48 · AC-51 · AC-52 · AC-53
- 카드의 「작업 22」를 보고 들어간 [작업] 화면에 4가 있으면 둘 다 믿기 어렵다. 같은 법으로 센다
- 원문을 읽지 않아도 된다. 시제품이 색인의 행동과 훅 기록의 트랙만으로 실제 기록의 30일에서 [작업]과 행동마다 같은 작업을 냈다. 더 드는 시간은 0.3초쯤이다

## 작업

- 계약은 검증 세션이 테스트 커밋에서 바꿨다: `actions`에 `sessions`가 들고, `lastWork`의 `branch`가 `work`가 된다
- 행동의 주인을 고르는 차례와 작업으로 묶는 코드는 [작업]의 것을 같이 쓴다. 대시보드용으로 베끼지 않는다. 지금 코드가 원문의 사건을 받게 되어 있으면, 필요한 칸만 받게 좁혀 둘이 같이 쓴다. [작업]의 답은 달라지지 않는다
- 주인의 차례는 본 에이전트의 파일이 먼저고, 그다음은 마지막 사건이 늦은 파일이다. 행동이 이른 파일로 고르면 이어 연 세션 때문에 세션이 더 세어진다
- 기간 밖의 행동도 읽는다. 작업의 이름과 갈래는 기간 밖의 행동으로 정해진다
- `ProjectCalls`는 `branches` · `baseBranches` 대신 센 값 `works`(작업과 세션의 수 · 마지막 작업)를 받는다. 기간에 행동이 없으면 `null`이다
- 행동의 칸을 세는 질의(`callCountsOf`)는 그대로 둔다
- 쓰지 않게 된 코드를 지운다. 다른 곳이 쓰는지 먼저 찾는다
- 화면은 `shared/api/schemas.ts`의 검사와 `pages/dashboard/model/project-card.ts`의 `workWords`를 새 계약에 맞춘다. 카드(`ui/project-card/project-card.tsx`의 `CardCounts`)에는 「4 작업」 뒤에 「4 세션」을 같은 꼴로 더하고, 0인 것은 쓰지 않는다. 사용자가 고른 모양이다
- `docs/system/dashboard.md`의 작업을 세는 문단 · 「맡는 것」 · 코드 자리와 `docs/system/glossary.md`의 「작업」을 새 세는 법에 맞춘다. 「트랙으로 묶으려면 세션 원문을 다시 읽어야 해서 30일이 느리다」는 틀린 글이라 지운다
- 멈춤: [작업]의 답이 달라져야만 되면 고치지 않고 검증 세션에 알린다
- 예상 냄새: `duplicated_code` · `flag_driven_generality`
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
