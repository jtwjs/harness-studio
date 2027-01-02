# Step 8: key-prs-by-repo

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-9 · R-11
- apps/playback/server/src/sources/session-log.ts · apps/playback/server/src/sources/session-index-store.ts · apps/playback/server/src/sources/changed-files.ts · apps/playback/server/src/model/work-apps.ts

## 의도

- 리뷰 1회차의 52e0fe1-2를 고친다. 다른 레포에 만든 PR의 번호가 이 레포의 합친 커밋과 섞이지 않는다. 색인의 칸은 그대로 하나이고, 번호 대신 「레포#번호」(`sample/repo#12`)를 담는다 (지휘, 2027-01-03)

## 작업

고칠 파일: 새 파일 `apps/playback/server/src/sources/github-repo.ts` · `apps/playback/server/src/sources/session-log.ts` · `apps/playback/server/src/sources/session-index-store.ts` · `apps/playback/server/src/sources/changed-files.ts` · `apps/playback/server/src/model/work-apps.ts`

```ts
// github-repo.ts
/** 소문자로 쓴 `owner/name`이다. GitHub의 주소가 아니면 `null`이다. */
export const gitHubRepoOf: (url: string) => string | null;
```

- `gitHubRepoOf`는 https · `git@github.com:` · `ssh://` 꼴과 PR의 주소를 모두 읽는다. 끝의 `.git`은 뗀다. 호스트는 `github.com`만 맞다
- 「레포#번호」를 만드는 함수도 이 파일에 하나 두고, 기록을 읽는 쪽과 git을 읽는 쪽이 같이 쓴다
- `SessionEvent`의 `madePr`은 `string | null`이다. 주소(`gitOperation.pr.url`)에서 레포를 읽고, 번호는 지금처럼 `number`에서 읽는다. 하나라도 없으면 `null`이다. 결과 글과 명령은 뒤지지 않는다
- `made_pr` 칸은 `TEXT`다. `MadePr`의 `pr`은 `string`이다. `READER_VERSION`은 5 그대로다. 이 PR에서 이미 올렸다
- `ChangedFiles`의 `merged`는 `Map<string, string[]>`이고 열쇠가 「레포#번호」다. 본 클론의 원격 `origin`의 받는 주소를 git으로 읽는다. 원격이 없거나 GitHub가 아니면 `merged`만 비우고 나머지는 읽는다. 실패로 보지 않는다
- `git remote -v`는 원격이 없어도 종료 0이고, 줄은 `origin<탭><주소> (fetch)`로 시작한다. 일부만 받은 클론에서는 그 뒤에 글자가 더 붙는다
- 원격의 주소를 로그나 오류에 남기지 않는다. 주소에 토큰이 든 레포가 있다
- `work-apps.ts`의 `madePrs`의 `pr`은 `string`이다. 여기서 레포를 견주지 않는다. 열쇠가 다르면 저절로 안 맞는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 주소를 읽는 정규식을 두 곳에 쓰지 않는다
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
