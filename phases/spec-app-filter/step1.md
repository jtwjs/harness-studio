# Step 1: fix-contract

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱이 든 줄
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-10
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/routes.ts(`scopeOf` · `ROUTES` · `ERROR_STATUS`) · 답 전체를 단언하는 서버 테스트는 검증 세션이 넘기기 전에 고친다: `day-routes.test.ts` · `routes.test.ts` · `rule-records.test.ts` · `model/day.test.ts` · `model/period-works.test.ts`

## 의도

- 맡는 수용 조건은 없다. 나란히 도는 두 묶음이 같이 쓸 계약을 굳힌다: 앱을 가리키는 값 · 앱을 묻는 쿼리 · 작업의 표식 · 지운 앱까지 아는 앱 목록
- `tdd: false`인 까닭: 수용 조건을 맡지 않는다

## 작업

고칠 파일: `apps/playback/server/src/contract.ts` · `apps/playback/server/src/routes.ts` · `apps/playback/server/src/day-routes.ts` · `apps/playback/server/src/rule-records.ts` · `apps/playback/server/src/model/day.ts` · `apps/playback/server/src/model/period-works.ts`

```ts
/** 앱 하나다. `folder`는 본 클론에서 본 경로다(`apps/admin`). */
export type ProjectApp = { folder: string; name: string };
// ProjectRow에 더한다. 본 클론에 지금 있는 폴더만 본다. git을 기다리지 않는다
apps: ProjectApp[];
/** `GET /api/projects/apps?project=<key>`. 폴더의 앱 뒤에, git에만 있는 앱(지웠거나 아직 안 합친 것)을 더한 전체다. */
export type ProjectAppsResponse = { apps: ProjectApp[] };

/** 앱이나 「공통」을 골랐을 때 이름 옆에 쓸 것이다. */
export type WorkAppNote = {
  /** 이 작업이 같이 바꾼 다른 앱의 이름이다. */
  otherApps: string[];
  /** 고른 앱을 커밋하지 않은 파일로만 안다. */
  isUncommitted: boolean;
  /** 바뀐 파일을 아직 못 찾았다. */
  isAppUnknown: boolean;
};
// DayWork와 PeriodWork에 더한다. 앱을 고르지 않았으면 `null`이다
appNote: WorkAppNote | null;
// DayResponse · PeriodResponse · RulesResponse에 더한다. 앱을 고르지 않았으면 늘 `false`다
isGitUnread: boolean;
// NoCountKey에 더한다. 앱을 골랐을 때 작업을 정하지 못하는 수(돈 횟수 등)다
"not-by-app"
```

- 앱을 묻는 쿼리는 `app` 하나다. 값은 `ProjectApp`의 `folder`이고 「공통」은 `/`다. 없으면 「전체」다. 받는 경로: 하루 · 활동 · 기간 · 규칙과 훅의 목록 · 규칙의 상세 · 훅의 상세
- 그 프로젝트에 없는 앱이면 `not-found`다. 프로젝트 없이 앱만 오면 `bad-request`다
- 까닭 · 원문 · 작업의 단계는 앱을 받지 않는다. 부른 번호나 작업 하나로 묻는 답이라 거를 것이 없다
- 이름이 같은 앱이 둘이면 `name`에 폴더의 경로를 쓴다. 아니면 마지막 폴더의 이름이다
- 이 step에서는 동작을 만들지 않는다. 새 칸은 `apps: []` · `appNote: null` · `isGitUnread: false`로 채운다. 새 경로는 `refuse("not-found")`만 답한다. `app` 쿼리는 아직 읽지 않는다
- 화면(`apps/playback/web`)은 고치지 않는다. 이 step 뒤에 화면의 타입 검사가 실패하는 것이 맞다
- 대시보드의 답에는 앱을 더하지 않는다
- 「분석」의 칸이 거른 답을 그대로 받을 수 있다: 앱을 골라도 답의 꼴이 같고, 거른 뒤의 수만 들어 있다
- 멈춤: 없음
- 예상 냄새: `speculative_generality`: 서버와 화면을 따로 가르는 칸을 미리 넣지 않는다
- 예상 냄새: `data_clumps`: 표식 셋은 `WorkAppNote` 하나로 묶는다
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
