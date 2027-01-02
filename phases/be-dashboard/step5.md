# Step 5: count-project-verdicts

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-4, AC-21, AC-29
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「불변 규칙」의 R-2, R-5
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/rule-rows.ts의 `onePerVerdict` · `isViolated` · `countJudgments` · apps/playback/server/src/sources/rule-log.ts · apps/playback/server/src/sources/log-lines.ts의 `createLogReader` · `findLogFiles` · apps/playback/server/src/sources/rule-files.ts의 `readRuleFiles`
- 옛 테스트: `readLogLines`와 `readRuleLog`의 못 읽은 파일 수를 단언하는 것

## 의도

- 채우는 수용 조건: AC-4 · AC-29의 계산 몫, AC-21의 규칙 몫

## 작업

- 새 파일 `apps/playback/server/src/model/dashboard-verdicts.ts`. 프로젝트마다 지킴 · 위반 · 가장 많이 위반한 규칙을 세고, 판정된 규칙의 수와 합계를 낸다

```ts
export type ProjectJudgments = {
  key: string;
  /** 고른 기간의 것이다. 같은 판정이 여러 줄일 수 있다. */
  judgments: Judgment[];
  /** 지금 있는 규칙의 이름이다. */
  rules: string[];
  hasHarness: boolean;
};
export const buildVerdicts: (
  projects: ProjectJudgments[],
  isUnreadable: boolean,
) => {
  /** `key`에서 간다. */
  projects: Map<string, DashboardProject["verdicts"]>;
  totals: Pick<DashboardResponse["totals"], "judged" | "verdicts">;
};
/** 그 기간의 판정을 다 읽지 못했는지다. */
export const isUnreadIn: (
  unreadable: RuleLog["unreadable"],
  range: Range,
) => boolean;
```

- 같은 판정이 여러 줄이면 `onePerVerdict`로 한 번만 센다. 강도를 적지 않은 규칙도 든다
- 판정된 규칙은 지킴이나 위반이 있고 지금도 있는 규칙의 이름이다. 프로젝트 둘의 이름이 같으면 하나다. `listed`도 이름으로 한 번만 센다
- 지킴과 위반이 0이면 `no-record`다. 해당 없음과 모름만 있는 것도 같다
- 가장 많이 위반한 규칙이 둘이면 나중에 위반한 것이다. 때도 같으면 이름의 차례로 앞의 것이다
- 하네스 설정이 없고 판정도 없는 프로젝트는 `no-harness`다. 판정이 있으면 그 수를 낸다
- `RuleLog`에 `unreadable: { folder: boolean; files: string[] }`을 더한다. 값은 파일의 이름이고 경로가 아니다. 파일을 따로 읽지 않고 `createLogReader`가 이미 아는 것을 낸다. `createLogReader`는 푼 줄을 들고 덧붙은 부분만 이어 읽는다. `createLogReader`는 `{ parsed, unreadable }`을 내고, 규칙 기록과 훅 기록의 `unreadableFiles`는 그 `files`의 수로 낸다. 폴더가 아예 없는 것(`isMissing`)은 못 읽은 것이 아니라 기록이 없는 것이다
- 고른 기간에 걸리는 달은 파일 이름의 `YYYY-MM`으로 안다. 그 달의 파일을 못 읽었거나 폴더를 못 읽었으면 모든 프로젝트와 합계가 `unreadable`이다. 기간 밖의 달은 보지 않는다. 이름이 그 꼴이 아닌 파일을 못 읽었으면 어느 기간에나 걸린 것으로 본다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 판정을 거르는 법을 새로 쓰지 않고 `rule-rows.ts`의 것을 부른다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run --filter '@harness-studio/playback-server' typecheck` 통과(`verify.typecheck` 가운데 서버 몫)
- `bun run lint` · `bun run format:check` 통과(`verify.lint` · `verify.format`)
- `verify.$step.test` 통과. 검증 세션이 판정한다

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
