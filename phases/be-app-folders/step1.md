# Step 1: save-app-folders

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-18, AC-21
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「추가한 목록 파일 (둘째 PR)」 · 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-6, R-7
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/project-list.test.ts

## 의도

- 채우는 수용 조건: AC-18. 앞 PR의 목록 파일을 그대로 읽는다. 목록 파일의 묶음에 앱 폴더를 적는다

## 작업

고칠 파일: `apps/playback/server/src/sources/project-list.ts`

- `read`의 답에 묶음마다의 앱 폴더를 더한다: 본 클론에서 `string[]`로 가는 `Map`. 칸이 없으면 `["apps/*"]`다
- 저장하는 함수를 더한다. 더하고 빼는 `change`와 같은 차례(`last`)에 선다. 쓰기 직전에 다시 읽고 그 묶음의 그 폴더만 바꾼다

```ts
changeAppFolder: (change: {
  clone: string;
  folder: string;
  use: AppFolderUse;
}) =>
  Promise<string[] | "projects-unreadable" | "projects-unsaved" | "not-found">;
```

- 꼴: 목록 파일의 `projects[]` 묶음에 `"apps": ["frontend", "services/*"]`. `whole`은 폴더의 이름, `children`은 이름 뒤에 `/*`, `none`은 그 폴더의 두 꼴을 다 뺀다. 칸이 없을 때 처음 바꾸면 `["apps/*"]`에서 시작한다
- `version`은 1 그대로다. 대시보드가 맨 위에 둔 `colors`와 모르는 칸은 그대로 남긴다. 앱 폴더는 맨 위가 아니라 묶음 안에 두어 부딪히지 않는다
- `apps`가 글자의 배열이 아니거나, 글이 빈 글자 · `/`로 시작함 · `.`이나 `..`이 든 경로 · 두 단계보다 깊은 꼴이면 목록 파일을 못 읽은 것(`projects-unreadable`)으로 본다. 빈 배열은 「앱 없음」이다
- 바뀐 것이 없으면 파일을 쓰지 않는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 읽고 바꾸고 갈아 끼우는 차례는 `change`와 함수 하나를 같이 쓴다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `모르는 칸과 색을 그대로 둔다`
  - `앱 칸을 읽을 수 없으면 아무것도 쓰지 않는다`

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
