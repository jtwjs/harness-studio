# Step 1: remember-project-colors

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-41, AC-44, AC-46, AC-49
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「프로젝트의 색 (첫째 PR)」 · 「불변 규칙」의 R-10
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/project-list.ts와 짝 테스트 · apps/playback/server/src/logs.ts(`createRecordReader`) · apps/playback/server/src/found-projects.ts(`withAdded`) · apps/playback/server/src/project-picks.ts(`changeAdded`)

## 의도

- 채우는 수용 조건: AC-41 · AC-44 · AC-46 · AC-49의 저장 몫. 다른 프로젝트를 더하거나 빼도 외운 색이 바뀌지 않게 한다

## 작업

- 새 파일 `apps/playback/server/src/model/project-colors.ts`

```ts
/** 본 클론의 경로에서 색 번호로 간다. `null`은 회색이다. */
export type ProjectColors = ReadonlyMap<string, number | null>;
/** 파일에서 읽은 값을 거른다. 틀린 번호와 겹친 번호는 없는 것이 된다. 겹치면 `added`의 차례로 앞의 것이 갖는다. */
export const readColors: (value: unknown, added: string[]) => ProjectColors;
/** `added`에 번호가 없는 것이 있으면 그 차례로 채운다. */
export const fillColors: (
  known: ProjectColors,
  added: string[],
) => ProjectColors;
export const changeColors: (
  known: ProjectColors,
  before: string[],
  after: string[],
) => ProjectColors;
```

- 규칙은 PRD 「상황별 동작」의 색 여섯 줄 그대로다. 한 번에 더한 것은 기억한 색이 있는 것부터 준다. 회색인 것을 빼면 그 줄을 지운다. 넘겨준 프로젝트의 줄도 지운다
- `ProjectList.read`의 답을 `{ clones: string[]; colors: ProjectColors } | "projects-unreadable"`로 바꾼다. 번호가 없는 것은 읽을 때 채워 내고 파일은 쓰지 않는다. `change`도 성공하면 같은 꼴을 낸다. 저장한 뒤 목록을 다시 읽지 않고 색을 알아야 한다
- `change`는 목록을 바꿀 때만 맨 위의 `colors`를 같이 쓴다. 한 번의 쓰기다. 목록이 그대로면 지금처럼 쓰지 않는다
- `colors`가 객체가 아니거나 틀린 값이 들어도 목록은 읽는다. 「목록 파일이 깨졌다」로 답하지 않는다
- 모르는 칸을 지우지 않는 지금 동작을 지킨다. 맨 위의 칸과 줄 안의 칸이 모두 그렇다. 다음 작업이 프로젝트마다 `apps` 칸을 더한다. `version`은 1 그대로다
- 부르는 쪽(`logs.ts` · `project-picks.ts`)은 `clones`만 꺼내 지금처럼 돈다. 색을 답에 싣는 것은 다음 step이다
- 멈춤: 없음
- 예상 냄새: `side_effects_in_calculation`: 번호를 정하는 계산은 `model`에, 읽고 쓰는 것은 `sources`에 둔다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 경계 테스트:
  - `색을 적다가 목록의 모르는 칸을 잃을 수 있는 경우`
  - `틀린 색 하나 때문에 추가한 목록을 모두 못 읽을 수 있는 경우`

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
