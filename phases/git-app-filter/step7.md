# Step 7: skip-missing-worktrees

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/changed-files.ts · apps/playback/server/src/model/work-apps.ts

## 의도

- 리뷰 1회차의 52e0fe1-1과 규칙 판정의 어김을 고친다. 폴더가 없는 워크트리 하나 때문에 레포 전체를 못 읽지 않는다

## 작업

고칠 파일: `apps/playback/server/src/sources/changed-files.ts` · `apps/playback/server/src/model/work-apps.ts` · `apps/playback/server/src/sources/session-index-store.ts`

- git은 잠근 워크트리(`git worktree lock`)에는 폴더가 없어도 `prunable`을 적지 않는다. `git status`를 부르기 전에 폴더가 있는지 보고, 없으면 건너뛴다. `prunable` 글자로 가르던 것은 이 확인으로 바꾼다
- 폴더가 있는데 `git status`가 실패하면 지금처럼 못 읽은 것이다. 실패를 잡아 빈 목록으로 바꾸지 않는다
- 코드가 하는 일을 다시 적은 주석을 지운다
  - `changed-files.ts`의 `RunGit`: 첫 문장을 지우고, 던지는 오류의 문장만 남긴다
  - `work-apps.ts`의 `Change`와 `placeWorksInApps` 위의 주석
  - `session-index-store.ts`의 `MadePr` 위의 「세션이 만든 PR 하나다.」
- 멈춤: 없음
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
