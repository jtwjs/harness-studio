# Step 4: place-works-in-apps

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱과 작업이 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-10
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/works.ts · apps/playback/server/src/model/works.test.ts

## 의도

- AC-15 · AC-22 · AC-25 · AC-32의 판단이다. 바뀐 파일로 작업의 앱을 정한다. 파일을 읽지 않는 계산이다

## 작업

고칠 파일: `apps/playback/server/src/model/work-apps.ts`

```ts
/** 「공통」이다. 폴더의 이름이 될 수 없는 글자다. */
export const COMMON_APP = "/";
export type WorkApps = {
  /** 본 클론에서 본 앱 폴더의 경로다. 비었으면 「공통」이다. */
  apps: { folder: string; isUncommitted: boolean }[];
  /** 바뀐 파일이 하나도 없는데 브랜치가 남아 있다. */
  isUnknown: boolean;
};
/** `patterns`는 `frontend`나 `apps/*` 꼴이다. 앱 밖이면 `null`이다. */
export const createAppOf: (
  patterns: string[],
) => (file: string) => string | null;
export const placeWorksInApps: (sources: {
  changed: ChangedFiles;
  patterns: string[];
  madePrs: { pr: number; work: string | null }[];
  workOfBranch: (branch: string) => string | null;
}) => (work: string) => WorkApps;
```

- 세 곳에서 찾은 파일을 모두 더한다. 한 작업에 PR이 여럿이면 모두, 브랜치가 여럿이면 모두다
- `apps/*`는 `apps/<폴더>/` 아래의 파일에만 맞는다. `apps/README.md`는 앱 밖이다. 점으로 시작하는 폴더는 앱이 아니다. 두 꼴에 다 맞으면 긴 쪽이다. `frontend` 꼴을 정하는 화면은 다섯째 PR이 만든다. 가르는 법은 여기서 한 번에 정한다
- `isUncommitted`는 그 앱의 파일이 커밋하지 않은 것에만 있을 때 `true`다
- 작업을 모르는 것은 `apps`가 비고 `isUnknown`이 `false`다. 세션의 작업(`s:`)도 만든 PR이 없으면 같다. 만든 PR이 있으면 다른 작업처럼 그 PR의 앱이다
- `ChangedFiles`의 타입은 `sources`에서 가져온다. 지금 `model`이 `HookLine`을 가져오는 것과 같다
- 작업의 앱은 고른 기간을 따르지 않는다. 같은 작업은 하루에서도 30일에서도 앱이 같다. 그래서 브랜치에서 작업을 찾을 때 기간 밖의 트랙도 쓴다. 훅 기록의 줄에는 `branch`와 `track`이 같이 있다. `model/works.ts`의 `groupWorks` · `placeWorks`에 기간 밖의 브랜치와 트랙을 넘기는 일은 이 step이 아니라 답을 거르는 step이 한다
- 멈춤: 없음
- 예상 냄새: `primitive_obsession`: 「공통」은 `COMMON_APP`으로만 가리킨다
- 예상 냄새: `duplicated_code`: 브랜치의 작업은 `model/works.ts`가 정한 것을 받는다. 여기서 이름을 다시 가르지 않는다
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
