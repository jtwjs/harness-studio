# Step 3: read-changed-files

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 git이 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-11
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/base-branch.ts · apps/playback/server/src/sources/main-clone.ts · apps/playback/server/src/sources/file-memory.ts의 `mapInBatches` · Bun의 자식 프로세스 문서(Context7, 레포가 쓰는 판)

## 의도

- AC-23 · AC-24 · AC-25 · AC-33이 기대는 읽기다. git을 부르는 곳은 이 파일 하나다

## 작업

고칠 파일: `apps/playback/server/src/sources/changed-files.ts`

```ts
export type ChangedFiles = {
  /** PR 번호마다, 합친 커밋이 바꾼 파일이다. */
  merged: Map<number, string[]>;
  /** 로컬에 남은 브랜치마다, 기준 브랜치와 갈라진 곳부터 커밋한 파일이다. */
  branches: Map<string, string[]>;
  /** 워크트리에 지금 열린 브랜치마다, 커밋하지 않은 파일이다. */
  uncommitted: Map<string, string[]>;
};
export const readChangedFiles: (options: {
  clone: string;
  baseBranches: string[];
  /** 기다리는 시간(ms)이다. */
  timeoutMs?: number;
}) => Promise<ChangedFiles | "git-unreadable">;
```

- 부르는 명령은 아래 넷과, 3번이 실패했을 때만 부르는 `git merge-base`다. 셸 없이 인자 배열로 부르고, 명령마다 `--no-optional-locks`를 붙인다
  1. `git for-each-ref`로 로컬 브랜치와 원격 기준 브랜치의 이름을 읽는다
  2. `git log --first-parent -z --name-only`로 원격 기준 브랜치의 제목과 바뀐 파일을 한 번에 읽는다. 제목 끝이 `(#번호)`인 것만 담고, 번호가 같으면 더한다
  3. `git diff -z --name-only <기준>...<브랜치>`로 갈라진 곳부터의 파일을 읽는다. 점 셋이라 기준 브랜치에서 합쳐 온 것은 들지 않는다. 실패하면 `git merge-base <기준> <브랜치>`의 종료 코드를 본다. 1이면 공통 조상이 없는 브랜치라 빈 목록으로 두고 나머지를 읽는다. 그 밖의 실패는 못 읽은 것이다
  4. `git worktree list --porcelain -z`와, 워크트리마다 `git status --porcelain=v1 -z --untracked-files=all`. 이름을 바꾼 파일은 옛 자리와 새 자리를 둘 다 담는다
- 견주는 기준은 원격 기준 브랜치다. 없으면 로컬 기준 브랜치다. 원격 기준 브랜치가 없는 것은 실패가 아니고 `merged`만 빈다. 둘 다 없으면 `branches`도 빈다
- 브랜치의 이름은 1번이 준 `refs/heads/…` 전체로만 넘긴다. `-`로 시작하는 이름이 옵션으로 읽히지 않는다. 요청에서 받은 글은 인자로 넘기지 않는다
- 원격에서 받지 않는다. 환경 변수에 `GIT_TERMINAL_PROMPT=0`을 준다
- 시간은 명령마다가 아니라 이 함수 전체에 3초다. 넘으면 도는 명령을 끄고 `"git-unreadable"`을 낸다. git이 없거나 명령이 실패해도 같다
- 폴더가 지워진 워크트리(`prunable`)와 브랜치 없이 연 워크트리는 건너뛴다. 실패로 보지 않는다
- 오류를 로그에 남길 때 경로와 브랜치 이름을 찍지 않는다
- 한계: 다른 작업 브랜치 위에 쌓은 브랜치는, 아래 브랜치의 파일도 바꾼 것으로 읽힌다. 아래를 스쿼시로 합친 뒤에도 그렇다. 위 브랜치가 기준 브랜치를 합쳐 오면 사라진다(2027-01-02에 임시 레포에서 확인). 테스트 하나로 지금 동작을 적어 둔다
- 테스트는 임시 폴더에 진짜 git 레포를 만들어 본다. 사용자의 git 설정을 읽지 않게 `GIT_CONFIG_GLOBAL` · `GIT_CONFIG_NOSYSTEM`을 준다. 만드는 도우미는 검증 세션이 `apps/playback/server/src/test/git-repo.ts`에 둔다
- 멈춤: 없음
- 예상 냄새: `side_effects_in_calculation`: 나온 글을 가르는 함수와 명령을 부르는 함수를 나눈다
- 예상 냄새: `long_function`: 명령 하나에 읽는 함수 하나다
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
