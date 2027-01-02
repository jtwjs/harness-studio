# Step 1: read-once-on-save

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「비기능」 · 「수용 조건」의 AC-1, AC-4
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「색인 맞추기 (둘째 PR)」 · 「불변 규칙」의 R-6, R-8
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/project-picks.ts(`changeAdded`) · routes.ts(`readRecords` · `createPlayback`) · found-projects.ts · model/projects.ts(`nameProjects`) · index-sync.ts(`follow`)
- 옛 테스트: project-picks.test.ts · routes.test.ts · index-sync.test.ts

## 의도

- 맡는 수용 조건은 없다. 저장의 답이 늦은 까닭 가운데 확인된 것을 없앤다. 지금은 저장 한 번에 기록 전체를 두 번 읽는다
- 답과 색인 맞추기의 결과는 지금과 같다

## 작업

- `changeAdded`는 기록을 저장하기 전에 한 번만 읽는다. 저장한 뒤의 답은 앞에 찾은 프로젝트와 저장된 목록으로 만든다
- 저장한 목록으로 색인 맞추기(`follow`)를 시작하는 일은 남긴다. 지금은 둘째로 읽을 때 저절로 시작된다. 빼면 추가해도 색인이 안 돈다
- 기록이 없어진 프로젝트를 빼면 그 이름은 답과 맞추기에서 빠진다. 남은 것의 `key`는 그대로다
- 목록 파일을 못 쓰면 지금처럼 까닭으로 답하고 맞추기를 시작하지 않는다
- 계약은 바꾸지 않는다
- 검증 세션이 쓸 테스트: 저장 한 번에 기록을 한 번만 읽는다 · 추가한 뒤 그 프로젝트의 색인이 돈다 · 기록이 없어진 것을 뺀 답. 뒤의 둘이 이미 있으면 새로 쓰지 않는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 추가했는지 가르는 일을 `findProjects`와 여기에 따로 쓰지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` 통과(`verify.typecheck`)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 `.claude/reports/project-pick/measure/pick-time.ts`로 이 step 앞의 코드와 뒤의 코드를 같은 때에 번갈아 재고, 부하와 같이 `summary`에 적는다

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
