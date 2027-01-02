# Step 2: try-app-folder-e2e

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-17, AC-30
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「테스트 전략」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/e2e/specs/project-pick.spec.ts · apps/playback/server/fixtures/start-e2e-server.ts

## 의도

- AC-17 · AC-30을 진짜 서버와 진짜 파일로 잇는다. 장부의 결정이 「파일에 쓰는 흐름마다 하나 둔다」이고, 앱 폴더 정하기는 파일에 쓰는 흐름이다

## 작업

고칠 파일: `apps/playback/server/fixtures/write-e2e-records.ts` · `.claude/rules/frontend.md`

- 장부의 아래 한 문장은 사용자가 2027-01-02에 이 글자만 허락했다(지휘가 전함). 머지를 물을 때 이 diff를 그대로 보인다
- 검증 세션이 `apps/playback/web/e2e/specs/app-folder.spec.ts`를 먼저 쓴다: 창에서 앱 폴더를 정한다 → 메뉴에 앱이 보인다 → 앱을 누른다 → 새로 고친다 → 제목과 앱이 그대로다
- 지어낸 기록에 맨 위 폴더가 둘인 git 레포를 하나 더한다. 만드는 곳은 `write-e2e-records.ts`다. 이름은 모두 지어낸 것이다
- `.claude/rules/frontend.md` 「핵심 사용자 흐름마다 E2E 하나」 결정 칸의 둘째 문장만 바꾼다
  - 지금: 「지금은 프로젝트를 추가하고 빼는 흐름 하나다.」
  - 새 글자: 「지금은 프로젝트를 추가하고 빼는 흐름과 앱 폴더를 정하는 흐름 둘이다.」
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 이 흐름에 필요한 레포 하나만 더한다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `bun run e2e` 통과. 검증 세션이 판정한다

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
