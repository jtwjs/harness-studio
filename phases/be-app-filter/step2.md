# Step 2: filter-day-and-period

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」의 앱이 든 줄 · 「수용 조건」의 AC-15, AC-22 ~ 25, AC-32, AC-33
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「앱 가르기 (셋째 PR부터)」 · 「불변 규칙」의 R-1, R-3, R-10
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-any-reason, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/day.test.ts · apps/playback/server/src/model/period-works.test.ts · apps/playback/server/src/model/range-records.test.ts · apps/playback/server/src/model/works.test.ts · apps/playback/server/src/day-routes.test.ts

## 의도

- 채우는 수용 조건: AC-15 · AC-23 · AC-24 · AC-25 · AC-32 · AC-33. 하루와 기간의 답을 고른 앱의 작업으로 거른다. AC-22의 두 수도 기간의 답에서 본다

## 작업

고칠 파일: `apps/playback/server/src/model/app-scope.ts` · `apps/playback/server/src/model/works.ts` · `apps/playback/server/src/model/range-records.ts` · `apps/playback/server/src/model/day.ts` · `apps/playback/server/src/model/period-works.ts` · `apps/playback/server/src/day-routes.ts` · `apps/playback/server/src/routes.ts`

- `model/app-scope.ts`: 읽은 범위에서 고른 앱의 작업만 남기는 계산 하나다. 하루 · 기간 · 활동 · [장치]가 모두 이것을 쓴다

```ts
export type AppScope = {
  app: string;
  /** git을 못 읽었으면 `null`이다. 그때는 모든 작업이 「공통」이다. */
  appsOf: ((work: string) => WorkApps) | null;
  nameOf: (folder: string) => string;
};
/** 작업을 모르는 것(`null`)은 「공통」이다. */
export const isInScope: (
  scope: AppScope | null,
  work: string | null,
) => boolean;
export const noteOf: (
  scope: AppScope | null,
  work: string,
) => WorkAppNote | null;
```

- 거르는 것: 작업 · 행동 · 지시 · 위반 · 게이트의 확인 · 읽지 못한 에이전트 파일의 수. 모두 작업의 열쇠로 거른다
- 「다시 막힘」과 다음 행동은 거르기 전의 기록으로 잇고, 이은 뒤에 거른다. 먼저 거르면 앞 행동이 빠져 답이 달라진다
- 작업을 모르는 위반은 「공통」에만 든다. 앱을 고르면 `unknownViolations`는 비었다. 기준 브랜치의 세션과 브랜치가 없는 세션은, 만든 PR이 있으면 그 PR의 앱에, 없으면 「공통」에 든다. `base`는 걸러진 세션만 센다
- 브랜치의 작업을 찾을 때 기간 밖의 트랙도 쓴다: 그 프로젝트의 훅 기록에서 `branch`와 `track`이 같이 있는 줄을 `model/works.ts`의 작업 이름을 정하는 곳에 넘긴다. 앱을 고르지 않은 답은 바뀌지 않는다
- PR 번호의 작업은 그 번호를 만든 행동의 작업이다. 그 행동이 읽은 범위에 없으면 그 행동의 브랜치로 찾는다
- 하루 · 기간 · 활동 · [장치]의 답은 앱을 골랐을 때만 git을 읽는다. 기록을 읽는 것과 나란히 읽는다. 「전체」의 답과 시간은 그대로다
- `recordedFrom`과 `measured`는 거르지 않는다
- `app`이 그 프로젝트의 앱도 「공통」도 아니면 `not-found`다
- 대시보드의 카드는 `model/dashboard-actions.ts`에서 `groupWorks`로 작업과 세션을 센다. [작업] 화면과 같은 코드다. 기간 밖의 트랙은 앱을 고른 답에만 넘겨 그 수를 바꾸지 않는다(지휘, 2027-01-03)
- 멈춤: 없음
- 예상 냄새: `shotgun_surgery`: 거르는 조건은 `isInScope` 한 곳이다
- 예상 냄새: `flag_driven_generality`: 답을 만드는 함수에 앱의 갈래를 넣지 않는다. 걸러진 범위를 받는다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `apps/playback/server/src/dashboard-source.test.ts` · `apps/playback/server/src/model/dashboard-actions.test.ts`가 고치지 않은 채 통과한다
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
