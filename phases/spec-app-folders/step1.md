# Step 1: fix-folder-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱 폴더가 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「추가한 목록 파일 (둘째 PR)」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 답 전체를 단언하는 서버 테스트는 검증 세션이 넘기기 전에 고친다: `routes.test.ts` · `project-picks.test.ts`

## 의도

- 맡는 수용 조건은 없다. 앱 폴더를 정하는 요청과 창의 답을 굳힌다
- `tdd: false`인 까닭: 수용 조건을 맡지 않는다

## 작업

고칠 파일: `apps/playback/server/src/contract.ts` · `apps/playback/server/src/routes.ts` · `apps/playback/server/src/project-picks.ts`

- 시작 조건: 앱으로 거르는 PR이 머지됐다. 머지된 main에서 이 묶음의 step이 적은 파일과 함수를 다시 찾아, 달라졌으면 step을 고친다
- 먼저 프로젝트 목록과 고르는 창의 답을 처음 한 번, 이어서 세 번 재어 `summary`에 적는다. 이 PR의 앞 수다

```ts
/** 앱 없음 · 폴더 전체가 앱 하나 · 하위 폴더마다 앱이다. */
export type AppFolderUse = "none" | "whole" | "children";
export type AppFolderSetting = {
  /** 레포의 맨 위 폴더다. 레포의 폴더를 읽지 못했으면 `null`이다. */
  folders: { folder: string; use: AppFolderUse; isMissing: boolean }[] | null;
  /** 지금 있는 폴더의 앱이다. */
  apps: ProjectApp[];
};
// ProjectPick에 더한다. 추가하지 않은 프로젝트면 `null`이다
appSetting: AppFolderSetting | null;
/** `POST /api/projects/apps`. `project`는 `ProjectRow`의 `key`다. 두 번 보내도 결과가 같다. */
export type ChangeAppFolderRequest = {
  project: string;
  folder: string;
  use: AppFolderUse;
};
export type ChangeAppFolderResponse = AppFolderSetting;
```

- 이 step에서는 동작을 만들지 않는다. `appSetting`은 `null`이고 새 경로는 `refuse("not-found")`만 답한다
- 고르는 창의 답은 git을 부르지 않는다
- 화면은 고치지 않는다. 이 step 뒤에 화면의 타입 검사가 실패하는 것이 맞다
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 폴더 여럿을 한 번에 바꾸는 요청을 만들지 않는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫. 화면은 다른 묶음이 계약에 맞춘다)
- `bunx eslint apps/playback/server` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다. 화면 몫은 보지 않는다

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
