# Step 3: change-app-folder

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-31
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「API (둘째 PR)」 · 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-6, R-7
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/project-picks.test.ts · apps/playback/server/src/routes.test.ts

## 의도

- 채우는 수용 조건: AC-31. 앱 폴더를 정하는 요청을 받는다

## 작업

고칠 파일: `apps/playback/server/src/project-picks.ts` · `apps/playback/server/src/routes.ts`

- `POST /api/projects/apps`를 `changeAdded`와 같은 차례로 답한다: 자료 폴더를 본다 → 기록을 읽는다 → 프로젝트를 찾는다 → 폴더를 견준다 → 저장한다
- `folder`는 지금 본 클론의 맨 위 폴더 이름과 글자가 같아야 한다. 아니면 `bad-request`이고 파일을 쓰지 않는다. 받은 글로 경로를 만들지 않는다
- 예외 하나: 이미 정해 둔 폴더가 레포에서 없어졌으면 `none`만 받는다. 안 그러면 「폴더 없음」인 줄을 뺄 수 없다
- 추가하지 않은 프로젝트면 `not-found`다
- 다른 출처의 요청은 이미 `packages/core`가 거절한다. JSON이 아닌 요청도 `readChange`처럼 거절한다
- 색인은 다시 만들지 않는다. 바뀜 알림은 목록 파일을 보는 것이 이미 보낸다
- 멈춤: 없음
- 예상 냄새: `large_class`: `routes.ts`에는 경로 하나와 부르는 줄만 더한다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `레포에 없는 폴더는 거절하고 목록 파일을 그대로 둔다`
  - `위 폴더를 가리키는 글은 거절하고 목록 파일을 그대로 둔다`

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
