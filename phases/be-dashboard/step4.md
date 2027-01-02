# Step 4: count-project-actions

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-5, AC-6, AC-22, AC-26, AC-28, AC-40, AC-48
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「요약의 답」 · 「불변 규칙」의 R-1, R-2, R-3, R-4
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-no-explicit-any, contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/secrets.md: secret-no-log. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/model/works.ts의 `createCountedBranchOf` · apps/playback/server/src/model/range-records.ts의 `periodRangeOf` · `dayRangeOf` · apps/playback/server/src/model/hook-rows.ts의 `dayKey` · apps/playback/web/src/entities/day/model/period.ts의 `periodSlots`(칸을 가르는 법)

## 의도

- 채우는 수용 조건: AC-6 · AC-22 · AC-28 · AC-40 · AC-48의 계산 몫

## 작업

- 새 파일 `apps/playback/server/src/model/dashboard-actions.ts`. 파일을 읽지 않는다

```ts
export type ProjectCalls = {
  key: string;
  counts: (CallCount & { session: string })[];
  /** 그 프로젝트의 모든 브랜치다. 고른 기간 밖의 것도 든다. 갈래 브랜치의 앞 이름이 있는지 여기서 본다. */
  branches: string[];
  baseBranches: string[];
  lastMs: number | null;
  /** 세션 기록을 세지 못한 까닭이다. 셌으면 `null`이다. `files`는 못 읽은 세션 기록의 수다. */
  missing: { none: "counting" } | { none: "unreadable"; files: number } | null;
};
export const slotStartsOf: (lastDay: string, days: PeriodDays) => number[];
export const buildProjectActions: (
  calls: ProjectCalls,
  period: { days: PeriodDays; lastDay: string },
) => Pick<DashboardProject, "lastActionAt" | "actions">;
export const sumActions: (
  projects: Pick<DashboardProject, "actions">[],
  slotsPerBar: 1 | 24,
) => Pick<DashboardResponse["totals"], "worked" | "bars">;
```

- 칸은 하루 24 · 7일 168 · 30일 30이다. 서머타임이 바뀌는 날에도 칸의 수는 같다. 화면의 `periodSlots`와 같은 법이다
- 작업은 `createCountedBranchOf`로 센다. 갈래 브랜치는 앞 이름의 브랜치가 있으면 하나다. 기준 브랜치와 브랜치가 없는 것은 세션마다 하나다
- 기간에 행동이 없으면 `actions`는 `no-record`이고 `lastActionAt`은 그대로 낸다
- 못 읽은 프로젝트는 `bars`와 `worked.value`에서 빼고 `worked.unread`에 센다. 하나라도 집계 중이면 `worked`와 `bars`가 `counting`이다
- 멈춤: 없음
- 예상 냄새: `primitive_obsession`: 까닭은 `contract.ts`의 이름으로만 쓴다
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
